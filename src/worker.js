import { DurableObject } from 'cloudflare:workers';
import { handleStorageRequest } from './storage-api.js';
import { currentSession, handleSessionRequest } from './session-api.js';
import { handleMasterRoomRequest } from './master-room-api.js';
import { handleAccountRequest, initializeFreshMasterRegistry } from './account-api.js';

const DEFAULT_TABLE = 'PADRAO';
const encoder = new TextEncoder();
function requestProtocols(request) {
    return String(request.headers.get('Sec-WebSocket-Protocol') || '')
        .split(',').map(v => v.trim()).filter(Boolean);
}

function normalizeTableCode(value) {
    const normalized = String(value || DEFAULT_TABLE)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40);
    return normalized || DEFAULT_TABLE;
}

function normalizePlayerCode(value) {
    return String(value || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 40);
}

function makeId(value) {
    const supplied = String(value || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
    return supplied || crypto.randomUUID().replace(/-/g, '');
}

function encodePacket(event, data) { return JSON.stringify({ e: event, d: data }); }

    function decodePacket(raw) { return JSON.parse(raw); }

    function emptyInitiativeState() {
    return { entries: [], activeId: null, round: 0, started: false };
}

function normalizeInitiativeState(rawState) {
    const source = rawState && typeof rawState === 'object' ? rawState : {};
    const entries = Array.isArray(source.entries) ? source.entries.slice(0, 200).map((entry, index) => ({
        id: String(entry && entry.id || `initiative_${index}`).slice(0, 100),
        name: String(entry && entry.name || 'Participante').slice(0, 120),
        value: Number.isFinite(Number(entry && entry.value)) ? Number(entry.value) : 0,
        kind: entry && entry.kind === 'player' ? 'player' : 'npc',
        code: normalizePlayerCode(entry && entry.code)
    })) : [];
    const activeId = source.activeId ? String(source.activeId).slice(0, 100) : null;
    return {
        entries,
        activeId: activeId && entries.some(entry => entry.id === activeId) ? activeId : null,
        round: Math.max(0, Math.floor(Number(source.round) || 0)),
        started: Boolean(source.started && activeId),
        combatMode: source.combatMode === true
    };
}

function normalizeClueInspectionState(rawState) {
    const source = rawState && typeof rawState === 'object' ? rawState : {};
    const clamp = (value, minimum, maximum, fallback = 0) => {
        const number = Number(value);
        return Math.max(minimum, Math.min(maximum, Number.isFinite(number) ? number : fallback));
    };
    return {
        type: source.type === 'book' ? 'book' : 'object',
        rotationX: clamp(source.rotationX, -90, 90, -8),
        rotationY: clamp(source.rotationY, -100000, 100000, 0),
        zoom: clamp(source.zoom, 0.5, 4, 1),
        panXRatio: clamp(source.panXRatio, -1.5, 1.5, 0),
        panYRatio: clamp(source.panYRatio, -1.5, 1.5, 0),
        aspect: clamp(source.aspect, 0, 8, 0),
        open: Boolean(source.open),
        spread: Math.max(0, Math.min(198, Math.floor(Number(source.spread) || 0))),
        turnDirection: Math.sign(Math.max(-1, Math.min(1, Number(source.turnDirection) || 0)))
    };
}

function normalizeClueForInspection(rawClue) {
    const source = rawClue && typeof rawClue === 'object' ? rawClue : {};
    let imageBudget = 18 * 1024 * 1024;
    const takeImage = value => {
        const image = String(value || '');
        if (!image || image.length > imageBudget) return '';
        imageBudget -= image.length;
        return image;
    };
    const type = source.type === 'book' ? 'book' : 'object';
    const safeColor = (value, fallback) => /^#[0-9a-f]{3,8}$/i.test(String(value || '').trim()) ? String(value).trim() : fallback;
    const clue = {
        id: String(source.id || `clue_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100),
        title: String(source.title || 'Pista').slice(0, 160),
        desc: String(source.desc || '').slice(0, 5000),
        type,
        thickness: Math.max(4, Math.min(40, Math.round((Number(source.thickness) || 18) / 2) * 2))
    };
    if (type === 'book') {
        clue.coverImg = takeImage(source.coverImg || source.img);
        clue.coverBackImg = takeImage(source.coverBackImg || clue.coverImg);
        clue.hasCustomBack = Boolean(source.hasCustomBack);
        clue.edgeColor = safeColor(source.edgeColor, '#4a2d18');
        clue.backEdgeColor = safeColor(source.backEdgeColor, '#4a2d18');
        clue.pages = (Array.isArray(source.pages) ? source.pages : []).slice(0, 100).map(page => ({
            img: takeImage(typeof page === 'string' ? page : page && (page.img || page.src))
        }));
    } else {
        clue.img = takeImage(source.img);
        clue.backImg = takeImage(source.backImg || clue.img);
        clue.edgeColor = safeColor(source.edgeColor, '#68686f');
    }
    return clue;
}

// Keep only the sixteen official trained Exílio domains in the compact
// character-card snapshot. Never persist the full character sheet here.
const PLAYER_TRAINED_SKILLS = [
    'ANOMALIAS', 'ATLETISMO', 'CONFRONTO', 'CONHECIMENTO',
    'DISCRIÇÃO', 'INFLUÊNCIA', 'INVESTIGAÇÃO', 'MEDICINA',
    'MOBILIDADE', 'OBSERVAÇÃO', 'OFÍCIO', 'PRECISÃO',
    'RESISTÊNCIA', 'SENSIBILIDADE', 'SOBREVIVÊNCIA', 'TECNOLOGIA'
];
function compactTrainedSkillDomains(source) {
    if (!source || typeof source !== 'object' || Array.isArray(source)) return null;
    const trained = {};
    for (const name of PLAYER_TRAINED_SKILLS) {
        const value = Number(source[name]);
        if (Number.isFinite(value) && value > 0) {
            trained[name] = Math.min(6, Math.max(0, Math.trunc(value)));
        }
    }
    return trained;
}

function playerMasterRevision(data) {
    const value = data?.fullData?.temporada?.masterRevision ?? data?.masterRevision;
    return Number.isSafeInteger(value) && value > 0 ? value : 0;
}

function compactPlayer(data) {
    return {
        codigo: normalizePlayerCode(data && (data.codigo || data.id)),
        id: normalizePlayerCode(data && (data.codigo || data.id)),
        mesa: normalizeTableCode(data && data.mesa),
        sheetType: 'temporada',
        nome: String(data && data.nome || '').slice(0, 120),
        foto: String(data && data.foto || '').slice(0, 1_700_000),
        corOverlay: String(data && data.corOverlay || '#8bccf6').slice(0, 24),
        nex: data && data.nex,
        defesa: data && data.defesa,
        vida_atual: data && data.vida_atual,
        vida_max: data && data.vida_max,
        sani_atual: data && data.sani_atual,
        sani_max: data && data.sani_max,
        modoCombate: Boolean(data && data.modoCombate),
        armaDisparoAtiva: data && data.armaDisparoAtiva || null,
        status: data && data.status || {},
        online: data && data.online !== false,
        openedByMaster: data && data.openedByMaster === true,
        masterRevision: playerMasterRevision(data),
        // Small gameplay summary: cards survive restarts without storing the
        // entire sheet's images, clues and inventory in Durable Object memory.
        exilioState: data && data.fullData && data.fullData.temporada && data.fullData.temporada.state
            ? (() => { const st = data.fullData.temporada.state; return {
                paranormalInfluence: st.paranormalInfluence || 0,
                origin: st.origin || 'Mundano', occupation: st.occupation || '',
                attrs: st.attrs || {}, resources: st.resources || {},
                skillDomains: compactTrainedSkillDomains(st.skillDomains || st.skills)
            }; })() : data && data.exilioState || null
    };
}

export class TableRoom extends DurableObject {
    constructor(ctx, env) {
        super(ctx, env);
        this.ctx = ctx;
        this.env = env;
        this.table = DEFAULT_TABLE;
        this.players = new Map();
        this.initiative = emptyInitiativeState();
        this.lumina = { mesa: DEFAULT_TABLE, enabled: false, caseId: 'aurora-adelanio' };
        this.inspection = null;
        this.cabinSession = null;
        this.chaseSession = null;

        ctx.blockConcurrencyWhile(async () => {
            if(ctx.id?.name==='SYSTEM_MASTER_PROFILE_V2'){
                await initializeFreshMasterRegistry(ctx,env);
                return;
            }
            this.table = normalizeTableCode(await ctx.storage.get('table'));
            const storedPlayers = await ctx.storage.list({ prefix: 'player:' });
            for (const [key, player] of storedPlayers) {
                this.players.set(key.slice(7), player);
            }
            this.initiative = await ctx.storage.get('initiative') || emptyInitiativeState();
            this.lumina = await ctx.storage.get('lumina') || { mesa: this.table, enabled: false, caseId: 'aurora-adelanio' };
            this.inspection = await ctx.storage.get('inspection') || null;
            this.cabinSession = await ctx.storage.get('cabin-session') || null;
            this.chaseSession = await ctx.storage.get('chase-session') || null;
        });
    }

    async fetch(request) {
        if (new URL(request.url).pathname === '/api/master-room'
            || new URL(request.url).pathname === '/api/master-key-check') {
            return handleMasterRoomRequest(request, this.ctx, this.env);
        }
        if (new URL(request.url).pathname === '/api/admin-auth-reset') {
            // This path is deliberately unreachable through the public router.
            // It can only be called by the owner's registry DO with the private
            // master Worker secret after consuming a one-use recovery link.
            const secret=String(this.env.MASTER_DATA_TOKEN||'');
            const proof=String(request.headers.get('X-OL-Internal-Auth')||'');
            let mismatch=secret.length^proof.length;
            for(let i=0;i<Math.max(secret.length,proof.length);i++)
                mismatch|=(secret.charCodeAt(i)||0)^(proof.charCodeAt(i)||0);
            if(request.method!=='POST'||secret.length<32||mismatch!==0)
                return Response.json({error:'forbidden'},{status:403});
            for(const ws of this.ctx.getWebSockets()){
                try{ws.close(4001,'Mesa reiniciada pelo mestre');}catch(_){}
            }
            // Clear EVERY stored entry in this old room: characters, sheet
            // chunks, clues, monsters, initiative, overlay, sessions and
            // invitation credentials. The new master receives a different,
            // clean room ID after the one-time recovery.
            await this.ctx.storage.deleteAll();
            this.table=DEFAULT_TABLE;
            this.players.clear();
            this.initiative=emptyInitiativeState();
            this.lumina={mesa:DEFAULT_TABLE,enabled:false,caseId:'aurora-adelanio'};
            this.inspection=null;
            this.cabinSession=null;this.chaseSession=null;
            return Response.json({ok:true,oldRoomErased:true});
        }
        if (new URL(request.url).pathname === '/api/account'
            || new URL(request.url).pathname === '/api/account-internal') {
            return handleAccountRequest(request, this.ctx, this.env);
        }
        if (new URL(request.url).pathname === '/api/session') {
            return handleSessionRequest(request, this.ctx, this.env);
        }
        if (new URL(request.url).pathname === '/api/storage') {
            return handleStorageRequest(request, this.ctx, this.env, code => this.disconnectPlayer(code));
        }
        if (request.headers.get('Upgrade') !== 'websocket') {
            return new Response('Expected WebSocket', { status: 426 });
        }
        const url = new URL(request.url);
        const protocols = requestProtocols(request);
        const nativeSession = await currentSession(request, this.ctx, this.env);
        const requestedTable = normalizeTableCode(url.searchParams.get('mesa'));
        if (this.table === DEFAULT_TABLE && requestedTable !== this.table) {
            this.table = requestedTable;
            await this.ctx.storage.put('table', this.table);
            this.lumina.mesa = this.table;
        }

        const [client, server] = Object.values(new WebSocketPair());
        const id = makeId(url.searchParams.get('client'));
        this.ctx.acceptWebSocket(server);
        server.serializeAttachment({
            id,
            authenticated: Boolean(nativeSession),
            isMaster: nativeSession?.role === 'master',
            nativeRole: nativeSession?.role || '',
            nativeCode: nativeSession?.code || '',
            nativeEdition: nativeSession?.edition || '',
            nativeCredentialHash: nativeSession?.credentialHash || '',
            isOverlay: false,
            isLumina: false,
            playerCode: ''
        });
        const headers = protocols.includes('ol-v1') ? { 'Sec-WebSocket-Protocol': 'ol-v1' } : undefined;
        return new Response(null, { status: 101, webSocket: client, headers });
    }

    meta(ws) {
        return ws.deserializeAttachment() || {};
    }

    updateMeta(ws, changes) {
        const next = { ...this.meta(ws), ...changes };
        ws.serializeAttachment(next);
        return next;
    }

    sockets() {
        return this.ctx.getWebSockets();
    }

    send(ws, event, data) {
        if (!ws || ws.readyState !== 1) return;
        try { ws.send(encodePacket(event, data)); } catch (error) {}
    }

    broadcast(event, data, predicate = null) {
        const packet = encodePacket(event, data);
        for (const ws of this.sockets()) {
            const meta = this.meta(ws);
            if (ws.readyState !== 1 || (predicate && !predicate(meta, ws))) continue;
            try { ws.send(packet); } catch (error) {}
        }
    }

    playerSockets(code) {
        const normalized = normalizePlayerCode(code);
        return this.sockets().filter(ws => this.meta(ws).playerCode === normalized);
    }

    async disconnectPlayer(code) {
        const targets = this.sockets().filter(ws => this.meta(ws).playerCode === code || this.meta(ws).nativeCode === code);
        for (const target of targets) {
            this.send(target, 'player_kicked', { mesa: this.table, codigo: code, reason: 'removed_by_master' });
            this.updateMeta(target, { playerCode: '' });
            try { target.close(4003, 'removed by master'); } catch (error) {}
        }

        this.players.delete(code);
        try { await this.ctx.storage.delete(`player:${code}`); } catch (error) {}
        if (this.inspection && this.inspection.codigo === code) {
            this.inspection = null;
            await this.persistInspection();
            this.broadcast('clue_inspection_stopped', { mesa: this.table, codigo: code, reason: 'removed_by_master' });
        }
        this.broadcast('player_disconnected', { codigo: code, mesa: this.table, reason: 'removed_by_master' });
    }

    async persistPlayer(player) {
        const compact = compactPlayer(player);
        if (!compact.codigo) return;
        try { await this.ctx.storage.put(`player:${compact.codigo}`, compact); } catch (error) {}
    }

    async persistInspection() {
        try {
            if (!this.inspection) {
                await this.ctx.storage.delete('inspection');
                return;
            }
            const serialized = JSON.stringify(this.inspection);
            if (encoder.encode(serialized).byteLength < 1_900_000) {
                await this.ctx.storage.put('inspection', this.inspection);
            }
        } catch (error) {}
    }

    cabinOwner() {
        const session=this.cabinSession;
        return session&&this.sockets().find(ws=>ws.readyState===1&&this.meta(ws).isMaster&&this.meta(ws).id===session.owner);
    }

    sendCabinToPlayer(ws, snapshot) {
        const meta=this.meta(ws);
        if(meta.nativeRole!=='player'||meta.nativeEdition!=='temporada')return;
        const code=normalizePlayerCode(meta.nativeCode);
        const systems=(snapshot?.systems||[]).filter(s=>s.team.some(p=>p.id===code)).map(s=>{
            const own=s.team.find(p=>p.id===code);
            return {...s,team:s.team.map(p=>({name:p.name,training:p.training,used:p.used,self:p.id===code})),own:{training:own.training,used:own.used}};
        });
        this.send(ws,'cabin_player_state',{mesa:this.table,revision:snapshot?.revision||'',systems});
    }

    sendCabinToOverlay(ws,snapshot){
        if(!this.meta(ws).isOverlay)return;
        // Only public progress, never character identifiers or private sheet data.
        const systems=(snapshot?.systems||[]).map(s=>({key:s.key,title:s.title,goal:s.goal,limit:s.limit,
            team:s.team.map(p=>p.name),round:s.round,dice:s.dice,locked:s.locked,heat:s.heat,smoke:s.smoke,hits:s.hits,
            pending:s.pending,lastRoll:s.lastRoll||null,status:s.status,busy:s.busy}));
        this.send(ws,'cabin_overlay_state',{mesa:this.table,visible:Boolean(snapshot?.overlay?.visible),active:snapshot?.overlay?.active||'light',systems});
    }

    chaseOwner(){
        return this.chaseSession&&this.sockets().find(ws=>ws.readyState===1&&this.meta(ws).isMaster&&this.meta(ws).id===this.chaseSession.owner);
    }
    sendChase(ws,snapshot){
        const meta=this.meta(ws),code=normalizePlayerCode(meta.nativeCode);
        const participants=snapshot?.participants||[];
        const rows=participants.map(p=>({name:p.name,distance:p.distance,acted:p.acted,result:p.result,roll:p.roll||null,self:p.id===code}));
        const common={mesa:this.table,revision:snapshot?.revision||'',round:snapshot?.round||0,dt:snapshot?.dt||13,event:snapshot?.event||0,phase:snapshot?.phase||'setup',message:snapshot?.message||'',participants:rows};
        if(meta.isOverlay)this.send(ws,'chase_overlay_state',{...common,visible:Boolean(snapshot?.visible)});
        if(meta.nativeRole==='player'&&meta.nativeEdition==='temporada')this.send(ws,'chase_player_state',{...common,assigned:participants.some(p=>p.id===code)&&snapshot.phase!=='setup'&&(snapshot.phase!=='ended'||snapshot.message==='Perseguição concluída.')});
    }

    normalizeMechanicRoll(raw, chase=false){
        if(!raw||typeof raw.id!=='string'||!raw.id||raw.id.length>80||!Number.isFinite(raw.at))return null;
        const clean={id:raw.id,at:raw.at};
        if(chase){
            if(!Array.isArray(raw.dice)||raw.dice.length!==2||raw.dice.some(v=>!Number.isInteger(v)||v<1||v>10)||!Number.isFinite(raw.total)||!Number.isFinite(raw.bonus)||!Number.isInteger(raw.delta))return null;
            return {...clean,dice:raw.dice,bonus:Math.trunc(raw.bonus),total:Math.trunc(raw.total),delta:Math.max(-6,Math.min(6,raw.delta))};
        }
        return {...clean,held:Array.isArray(raw.held)?raw.held.slice(0,4).map(Boolean):[],kind:String(raw.kind||'').slice(0,20)};
    }
    async webSocketMessage(ws, rawMessage) {
        let packet;
        try { packet = decodePacket(rawMessage); } catch (error) { return; }
        if (!packet || typeof packet.e !== 'string') return;
        await this.handleEvent(ws, packet.e, packet.d);
    }

    async handleEvent(ws, event, rawData) {
        const data = rawData && typeof rawData === 'object' ? rawData : rawData;
        let meta = this.meta(ws);
        if (meta.nativeRole === 'player') {
            const owner = await this.ctx.storage.get(
                'sheet:' + meta.nativeEdition + ':' + meta.nativeCode + ':owner-sha256');
            if (!owner || owner !== meta.nativeCredentialHash) {
                try { ws.close(4003, 'player access revoked'); } catch (_) {}
                return;
            }
            if (['status_change','rolagem_feita','clue_inspection_start',
                'clue_inspection_update','clue_inspection_stop'].includes(event)) {
                const code = normalizePlayerCode(
                    data && (data.codigo || data.id) || meta.playerCode || meta.nativeCode);
                if (code !== meta.nativeCode) return;
            }
        }


        if(event==='chase_master_state'){
            if(!meta.isMaster||!data||typeof data.revision!=='string'||data.revision.length>80||!Array.isArray(data.participants)||data.participants.length>30||JSON.stringify(data).length>24000)return;
            const bounded=(v,min,max)=>Math.max(min,Math.min(max,Math.trunc(Number(v)||0)));
            const participants=data.participants.filter(p=>p&&normalizePlayerCode(p.id)).map(p=>({id:normalizePlayerCode(p.id),name:String(p.name||'Personagem').slice(0,100),distance:bounded(p.distance,0,6),acted:Boolean(p.acted),result:String(p.result||'').slice(0,300),roll:this.normalizeMechanicRoll(p.roll,true)}));
            const snapshot={revision:data.revision,participants,round:bounded(data.round,0,999),dt:bounded(data.dt,11,21),event:bounded(data.event,0,8),phase:['setup','acting','resolved','ended'].includes(data.phase)?data.phase:'setup',message:String(data.message||'').slice(0,400),visible:Boolean(data.visible)};
            const oldChase=this.chaseSession?.snapshot;
            const freshRolls=participants.filter(p=>p.roll?.id&&!oldChase?.participants?.some(old=>old.id===p.id&&old.roll?.id===p.roll.id));
            this.chaseSession={owner:meta.id,snapshot};await this.ctx.storage.put('chase-session',this.chaseSession);
            if(this.chaseSession?.snapshot.revision===snapshot.revision){for(const target of this.sockets())this.sendChase(target,snapshot);}
            for(const target of this.sockets()){const recipient=this.meta(target);if(recipient.nativeRole!=='player'||recipient.nativeEdition!=='temporada')continue;const own=freshRolls.find(p=>p.id===normalizePlayerCode(recipient.nativeCode));if(own)this.send(target,'mechanic_roll',{kind:'chase',name:own.name,roll:own.roll});}
            return;
        }
        if(event==='chase_player_ready'){this.sendChase(ws,this.chaseOwner()?this.chaseSession.snapshot:null);return;}
        if(event==='chase_player_action'){
            if(meta.nativeRole!=='player'||meta.nativeEdition!=='temporada'||!data)return;
            const owner=this.chaseOwner(),snapshot=owner&&this.chaseSession.snapshot,code=normalizePlayerCode(meta.nativeCode);
            const p=snapshot?.participants.find(p=>p.id===code);
            if(!p||snapshot.phase!=='acting'||p.acted||p.distance<=0||p.distance>=6||data.round!==snapshot.round){this.sendChase(ws,snapshot);return;}
            if(!['run','shortcut','hide','aid','obstacle'].includes(data.action))return;
            this.send(owner,'chase_player_action',{id:code,round:snapshot.round,action:data.action,skill:String(data.skill||'').slice(0,40),target:Number.isInteger(data.target)?data.target:-1});return;
        }
        if(event==='cabin_master_state'){
            if(!meta.isMaster||!data||typeof data.revision!=='string'||data.revision.length>80||!Array.isArray(data.systems)||data.systems.length>3)return;
            if(JSON.stringify(data).length>28000)return;
            const keys=new Set(['light','fire','water']);
            const systems=data.systems.filter(s=>s&&keys.has(s.key)&&Array.isArray(s.team)).map(s=>{
                const team=s.team.slice(0,2).filter(p=>p&&normalizePlayerCode(p.id)).map(p=>({id:normalizePlayerCode(p.id),name:String(p.name||'Personagem').slice(0,100),training:p.training||null,used:Boolean(p.used)}));
                return {key:s.key,title:String(s.title||'').slice(0,40),goal:String(s.goal||'').slice(0,160),limit:s.limit,team,round:s.round,dice:s.dice,locked:s.locked,heat:s.heat,smoke:s.smoke,hits:s.hits,pending:s.pending,lastRoll:this.normalizeMechanicRoll(s.lastRoll),status:s.status,busy:Boolean(s.busy),message:String(s.message||'').slice(0,400),history:Array.isArray(s.history)?s.history.slice(-12).map(x=>String(x).slice(0,250)):[]};
            });
            const snapshot={revision:data.revision,systems,overlay:{visible:Boolean(data.overlay?.visible),active:keys.has(data.overlay?.active)?data.overlay.active:'light'}};
            const oldCabin=this.cabinSession?.snapshot;
            const freshRolls=systems.filter(s=>s.pending&&s.lastRoll?.id&&!oldCabin?.systems?.some(old=>old.key===s.key&&old.lastRoll?.id===s.lastRoll.id));
            this.cabinSession={owner:meta.id,snapshot};
            await this.ctx.storage.put('cabin-session',this.cabinSession);
            if(this.cabinSession?.snapshot.revision===snapshot.revision)for(const target of this.sockets()){this.sendCabinToPlayer(target,snapshot);this.sendCabinToOverlay(target,snapshot);}
            for(const target of this.sockets()){const recipient=this.meta(target);if(recipient.nativeRole!=='player'||recipient.nativeEdition!=='temporada')continue;const id=normalizePlayerCode(recipient.nativeCode);for(const game of freshRolls)if(game.team.some(p=>p.id===id))this.send(target,'mechanic_roll',{kind:'cabin',key:game.key,game:{pending:game.pending,dice:game.dice,lastRoll:game.lastRoll}});}
            return;
        }
        if(event==='cabin_player_ready'){
            this.sendCabinToPlayer(ws,this.cabinOwner()?this.cabinSession.snapshot:null);return;
        }
        if(event==='cabin_player_action'){
            if(meta.nativeRole!=='player'||meta.nativeEdition!=='temporada'||!data)return;
            const owner=this.cabinOwner(),snapshot=owner&&this.cabinSession.snapshot;
            const code=normalizePlayerCode(meta.nativeCode);
            const system=snapshot?.systems.find(s=>s.key===data.key&&s.team.some(p=>p.id===code));
            if(!system||data.revision!==snapshot.revision||system.busy||system.status!=='ready'){
                this.sendCabinToPlayer(ws,snapshot);return;
            }
            if(!['roll','feed','vent','increase','decrease','confirm','lock','help'].includes(data.action))return;
            this.send(owner,'cabin_player_action',{revision:snapshot.revision,key:system.key,id:code,action:data.action,target:Number.isInteger(data.target)?Math.max(0,Math.min(3,data.target)):0,amount:Number.isInteger(data.amount)?Math.max(-3,Math.min(3,data.amount)):0});
            return;
        }

        if (event === 'master_ready') {
            if (!meta.isMaster) {
                this.send(ws, 'auth_error', { reason: 'master_required' });
                return;
            }
            this.send(ws, 'players_snapshot', [...this.players.values()].filter(player =>
                player && (player.online !== false || player.openedByMaster === true)));
            this.send(ws, 'initiative_state_updated', this.initiative);
            this.send(ws, 'lumina_state_updated', this.lumina);
            return;
        }

        if (event === 'kick_player') {
            if (!meta.isMaster || !data || typeof data !== 'object') return;
            const code = normalizePlayerCode(data.codigo || data.id);
            if (!code) return;

            await this.disconnectPlayer(code);
            return;
        }

        if (event === 'lumina_ready') {
            this.updateMeta(ws, { isLumina: true });
            this.send(ws, 'lumina_state_updated', this.lumina);
            return;
        }

        if (event === 'lumina_master_set') {
            if (!meta.isMaster || !data || typeof data !== 'object') return;
            this.lumina = { mesa: this.table, enabled: Boolean(data.enabled), caseId: 'aurora-adelanio' };
            await this.ctx.storage.put('lumina', this.lumina);
            this.broadcast('lumina_state_updated', this.lumina);
            return;
        }

        if (event === 'overlay_ready' || event === 'clue_overlay_ready') {
            this.updateMeta(ws, { isOverlay: true });
            if (event === 'overlay_ready') {
                this.send(ws, 'players_snapshot', [...this.players.values()]);
                this.send(ws, 'initiative_state_updated', this.initiative);
                this.sendCabinToOverlay(ws,this.cabinOwner()?this.cabinSession.snapshot:null);
                this.sendChase(ws,this.chaseOwner()?this.chaseSession.snapshot:null);
            }
            if (this.inspection) this.send(ws, 'clue_inspection_started', this.inspection);
            return;
        }

        if (event === 'clue_inspection_start') {
            if (!meta.authenticated || !data || typeof data !== 'object' || !data.clue) return;
            const code = normalizePlayerCode(data.codigo || meta.playerCode);
            const registeredCode = normalizePlayerCode(meta.playerCode);
            if (!code || (registeredCode && registeredCode !== code)) return;
            const clue = normalizeClueForInspection(data.clue);
            this.inspection = {
                mesa: this.table,
                codigo: code,
                jogador: String(data.jogador || 'Jogador').slice(0, 120),
                clue,
                state: normalizeClueInspectionState({ ...data.state, type: clue.type })
            };
            await this.persistInspection();
            this.broadcast('clue_inspection_started', this.inspection);
            return;
        }

        if (event === 'clue_inspection_update') {
            if (!meta.authenticated || !data || typeof data !== 'object') return;
            const code = normalizePlayerCode(data.codigo || meta.playerCode);
            if (!this.inspection || this.inspection.codigo !== code) return;
            if (data.clueId && String(data.clueId) !== this.inspection.clue.id) return;
            this.inspection.state = normalizeClueInspectionState({ ...data.state, type: this.inspection.clue.type });
            this.broadcast('clue_inspection_updated', {
                mesa: this.table,
                codigo: code,
                clueId: this.inspection.clue.id,
                state: this.inspection.state
            });
            return;
        }

        if (event === 'clue_inspection_stop') {
            if (!meta.authenticated) return;
            const source = data && typeof data === 'object' ? data : {};
            const code = normalizePlayerCode(source.codigo || meta.playerCode);
            if (!this.inspection || this.inspection.codigo !== code) return;
            this.inspection = null;
            await this.persistInspection();
            this.broadcast('clue_inspection_stopped', { mesa: this.table, codigo: code });
            return;
        }

        if (event === 'initiative_state_change') {
            if (!meta.isMaster) return;
            this.initiative = normalizeInitiativeState(data);
            await this.ctx.storage.put('initiative', this.initiative);
            this.broadcast('initiative_state_updated', this.initiative);
            return;
        }

        if (event === 'status_change') {
            if (!meta.authenticated || !data || typeof data !== 'object') return;
            const code = normalizePlayerCode(data.codigo || data.id);
            if (!code) return;
            const registeredCode = normalizePlayerCode(meta.playerCode);
            if (registeredCode && registeredCode !== code) return;
            // Sinalize uma entrada nova apenas quando não houver outra aba ativa
            // deste jogador. Assim o overlay libera retratos ocultos após o
            // reingresso pelo convite, sem tratar cada edição da ficha como login.
            const freshConnection = registeredCode !== code
                && !this.playerSockets(code).some(target => target !== ws);
            let previous = this.players.get(code) || {};
            const incomingRevision = playerMasterRevision(data);
            if (incomingRevision > playerMasterRevision(previous)) {
                const manifest = await this.ctx.storage.get('sheet:temporada:' + code + ':manifest');
                if (incomingRevision !== (manifest?.masterRevision || 0)) return;
                previous = this.players.get(code) || {};
            }
            const currentRevision = playerMasterRevision(previous);
            if (incomingRevision < currentRevision) {
                // Send at most one correction per revision to this socket; old
                // cached clients must not create an endless request/reply loop.
                if (meta.lastRejectedRevision !== currentRevision) {
                    this.updateMeta(ws, { lastRejectedRevision: currentRevision });
                    if (previous.fullData) this.send(ws, 'player_data_updated', { ...previous, syncCorrection: true });
                    else this.send(ws, 'sync_requested', { mesa: this.table, codigo: code, reload: true });
                }
                return;
            }
            meta = this.updateMeta(ws, { playerCode: code, lastRejectedRevision: 0 });
            const player = { ...previous, ...data, codigo: code, id: code, mesa: this.table,
                masterRevision: playerMasterRevision(data),
                online: true, openedByMaster: previous.openedByMaster === true };
            this.players.set(code, player);
            await this.persistPlayer(player);
            if (freshConnection) {
                this.broadcast('player_connected', { codigo: code, mesa: this.table });
            }
            if (this.players.get(code) === player) this.broadcast('update_mestre', player);
            return;
        }

        if (event === 'master_open_sheet') {
            if (!meta.isMaster || !data || typeof data !== 'object'
                || data.sheetType !== 'temporada' || !data.fullData?.temporada?.state) return;
            const code = normalizePlayerCode(data.codigo || data.id);
            if (!code) return;
            const previous = this.players.get(code) || {};
            const online = this.playerSockets(code).some(target => target.readyState === 1);
            // A master's read-only opening is not a player connection and must
            // never overwrite a live player's packet or push old data to them.
            const usePrevious = online || playerMasterRevision(data) < playerMasterRevision(previous);
            const player = { ...previous, ...(usePrevious ? {} : data), codigo: code,
                id: code, mesa: this.table, online, openedByMaster: true };
            this.players.set(code, player);
            await this.persistPlayer(player);
            if (this.players.get(code) === player) this.broadcast('update_mestre', player);
            return;
        }

        if (event === 'master_close_sheet') {
            if (!meta.isMaster || !data || typeof data !== 'object') return;
            const code = normalizePlayerCode(data.codigo || data.id);
            const previous = this.players.get(code);
            if (!code || !previous || !previous.openedByMaster) return;
            const online = this.playerSockets(code).some(target => target.readyState === 1);
            const player = { ...previous, online, openedByMaster: false };
            this.players.set(code, player);
            await this.persistPlayer(player);
            if (online) this.broadcast('update_mestre', player);
            else this.broadcast('player_disconnected', {
                codigo: code, mesa: this.table, reason: 'closed_by_master'
            });
            return;
        }

        if (event === 'master_update_player') {
            if (!meta.isMaster || !data || typeof data !== 'object' || !data.fullData) return;
            const code = normalizePlayerCode(data.codigo || data.id);
            if (!code) return;
            const incomingRevision = playerMasterRevision(data);
            if (incomingRevision) {
                const manifest = await this.ctx.storage.get('sheet:temporada:' + code + ':manifest');
                if (incomingRevision !== (manifest?.masterRevision || 0)) return;
            }
            const previous = this.players.get(code) || {};
            if (incomingRevision < playerMasterRevision(previous)) return;
            const player = { ...previous, ...data, codigo: code, id: code, mesa: this.table,
                masterRevision: playerMasterRevision(data),
                online: this.playerSockets(code).some(target => target.readyState === 1),
                openedByMaster: previous.openedByMaster === true };
            this.players.set(code, player);
            await this.persistPlayer(player);
            if (this.players.get(code) !== player) return;
            for (const target of this.playerSockets(code)) this.send(target, 'player_data_updated', player);
            this.broadcast('update_mestre', player);
            return;
        }

        if (event === 'grant_catalog_item') {
            if (!meta.isMaster || !data || typeof data !== 'object') return;
            const rawItem = data.item;
            if (!rawItem || typeof rawItem !== 'object') return;
            const name = String(rawItem.n || '').trim().slice(0, 120);
            if (!name) return;
            const recipients = new Set((Array.isArray(data.codigos) ? data.codigos : []).map(normalizePlayerCode).filter(Boolean));
            const item = {
                id: String(rawItem.id || `master_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80),
                n: name,
                w: Math.max(0, Math.min(999, Number(rawItem.w) || 0)),
                d: String(rawItem.d || '').slice(0, 5000),
                eq: true,
                type: ['arma', 'municao', 'comum'].includes(rawItem.type) ? rawItem.type : 'comum',
                dmg: String(rawItem.dmg || '0').slice(0, 40),
                extra: String(rawItem.extra || '0').slice(0, 40),
                crit: String(rawItem.crit || '20/x2').slice(0, 40),
                skill: String(rawItem.skill || 'Luta').slice(0, 60),
                img: String(rawItem.img || '').slice(0, 3000),
                atkType: String(rawItem.atkType || 'Corpo a corpo').slice(0, 40),
                atk: Math.max(1, Math.min(20, Number(rawItem.atk) || 1)),
                range: String(rawItem.range || 'Curto').slice(0, 40),
                ammo: String(rawItem.ammo || 'Nenhuma').slice(0, 40),
                capacity: Math.max(0, Math.min(999, Number(rawItem.capacity) || 0)),
                currentShots: Math.max(0, Math.min(999, Number(rawItem.currentShots) || 0))
            };
            for (const target of this.sockets()) {
                const targetMeta = this.meta(target);
                if (!targetMeta.playerCode || (recipients.size && !recipients.has(targetMeta.playerCode))) continue;
                this.send(target, 'catalog_item_granted', { item });
            }
            return;
        }

        if (event === 'rolagem_feita') {
            if (!meta.authenticated || !data || typeof data !== 'object') return;
            const code = normalizePlayerCode(data.codigo || meta.playerCode);
            const registeredCode = normalizePlayerCode(meta.playerCode);
            if (!code || (registeredCode && registeredCode !== code)) return;
            if (!registeredCode) meta = this.updateMeta(ws, { playerCode: code });
            const rollData = { ...data, codigo: code, mesa: this.table };
            this.broadcast('novo_log', rollData);
            if (code && /^iniciativa\b/i.test(String(data.acao || '').trim())) {
                this.broadcast('initiative_rolled', rollData);
            }
            return;
        }

        if (event === 'request_player') {
            if (!meta.isMaster) return;
            const source = data && typeof data === 'object' ? data : { codigo: data };
            const code = normalizePlayerCode(source.codigo || source.id);
            const player = this.players.get(code);
            if (player) this.send(ws, 'update_mestre', player);
            if (!player || !player.fullData) {
                for (const target of this.playerSockets(code)) this.send(target, 'sync_requested', { mesa: this.table, codigo: code });
            }
        }
    }

    async cleanupSocket(ws) {
        const meta = this.meta(ws);
        if(meta.isMaster&&this.cabinSession?.owner===meta.id&&!this.sockets().some(target=>target!==ws&&target.readyState===1&&this.meta(target).id===meta.id&&this.meta(target).isMaster)){
            this.cabinSession=null;await this.ctx.storage.delete('cabin-session');for(const target of this.sockets())if(target!==ws){this.sendCabinToPlayer(target,null);this.sendCabinToOverlay(target,null);}
        }
        if(meta.isMaster&&this.chaseSession?.owner===meta.id&&!this.sockets().some(target=>target!==ws&&target.readyState===1&&this.meta(target).id===meta.id&&this.meta(target).isMaster)){
            this.chaseSession=null;await this.ctx.storage.delete('chase-session');for(const target of this.sockets())if(target!==ws)this.sendChase(target,null);
        }
        const code = normalizePlayerCode(meta.playerCode);
        if (!code) return;
        const hasOtherSocket = this.sockets().some(target => target !== ws && this.meta(target).playerCode === code);
        if (hasOtherSocket) return;
        const player = this.players.get(code);
        if (player) {
            player.online = false;
            this.players.set(code, player);
            await this.persistPlayer(player);
            this.broadcast('player_disconnected', { codigo: code, mesa: this.table });
        }
        if (this.inspection && this.inspection.codigo === code) {
            this.inspection = null;
            await this.persistInspection();
            this.broadcast('clue_inspection_stopped', { mesa: this.table, codigo: code, reason: 'disconnect' });
        }
    }

    async webSocketClose(ws) {
        await this.cleanupSocket(ws);
    }

    async webSocketError(ws) {
        await this.cleanupSocket(ws);
    }
}

export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        if (url.pathname === '/health') {
            return Response.json({ ok: true, realtime: true });
        }
        if (url.pathname === '/api/master-room') {
            // A fixed Durable Object holds the owner's code across devices and deployments.
            return env.TABLE_ROOMS.getByName('SYSTEM_MASTER_PROFILE_V1').fetch(request);
        }
        if (url.pathname === '/api/account') {
            return env.TABLE_ROOMS.getByName('SYSTEM_MASTER_PROFILE_V2').fetch(request);
        }
        if (url.pathname === '/api/storage' || url.pathname === '/api/session') {
            const table = normalizeTableCode(url.searchParams.get('mesa'));
            return env.TABLE_ROOMS.getByName(table).fetch(request);
        }
        if (url.pathname === '/ws') {
            if (request.headers.get('Upgrade') !== 'websocket') {
                return new Response('Expected WebSocket', { status: 426 });
            }
            const table = normalizeTableCode(url.searchParams.get('mesa'));
            return env.TABLE_ROOMS.getByName(table).fetch(request);
        }
        if (url.pathname === '/socket.io/socket.io.js') {
            const assetUrl = new URL('/realtime-client.js', url);
            const assetResponse = await env.ASSETS.fetch(new Request(assetUrl, request));
            const headers = new Headers(assetResponse.headers);
            headers.set('Cache-Control', 'no-store');
            return new Response(assetResponse.body, {
                status: assetResponse.status,
                statusText: assetResponse.statusText,
                headers
            });
        }
        // Legacy URLs only redirect. No first-season page or application runs here.
        if (/^\/(?:ficha|mestre)(?:\.html)?\/?$/i.test(url.pathname)) {
            const isMaster = /^\/mestre/i.test(url.pathname);
            url.pathname = isMaster ? '/mestre-temporada.html' : '/ficha-temporada.html';
            url.searchParams.set('temporada', '2');
            return Response.redirect(url.toString(), 308);
        }
        return env.ASSETS.fetch(request);
    }
};
