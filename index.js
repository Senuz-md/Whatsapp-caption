const { 
    default: makeWASocket, 
    useMultiFileAuthState, 
    downloadContentFromMessage,
    delay,
    disconnectReason
} = require("@whiskeysockets/baileys");
const cron = require('node-cron');
const axios = require('axios');
const pino = require('pino');

async function startSenuzBot() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info');
    
    const sock = makeWASocket({
        auth: state,
        printQRInTerminal: true,
        logger: pino({ level: 'silent' })
    });

    sock.ev.on('creds.update', saveCreds);

    const mainCaption = "> ᴘᴏᴡᴇʀᴅ ʙʏ┋© ꜱᴇɴᴜᴢ ⑉〆";
    let sleepingStatusKey = null; // රෑ 12 status එකේ ID එක මතක තබා ගැනීමට

    // --- 1. රෑ 12:00 ට Sleeping Mode Status එක පල කිරීම ---
    cron.schedule('0 0 * * *', async () => {
        console.log("Sleeping Mode Status එක පල කරමින්...");
        try {
            const imageUrl = 'https://files.catbox.moe/son5ys.jpg';
            const sleepCaption = `*Our Sleeping Mode Activated🌙*\n${mainCaption}`;

            const response = await axios.get(imageUrl, { responseType: 'arraybuffer' });
            const buffer = Buffer.from(response.data, 'utf-8');

            const sentStatus = await sock.sendMessage('status@broadcast', {
                image: buffer,
                caption: sleepCaption
            }, { statusJidList: [] });

            sleepingStatusKey = sentStatus.key; // පසුව මැකීමට ID එක save කරගන්නවා
            console.log("Sleeping Status එක සාර්ථකව පල කළා!");
        } catch (err) {
            console.error("Sleep Status Error: ", err);
        }
    }, {
        timezone: "Asia/Colombo"
    });

    // --- 2. උදේ 6:30 ට එම Status එක මැකීම ---
    cron.schedule('30 6 * * *', async () => {
        console.log("උදේ 6:30 යි. Sleeping Status එක මකා දමමින්...");
        try {
            if (sleepingStatusKey) {
                await sock.sendMessage('status@broadcast', { delete: sleepingStatusKey });
                sleepingStatusKey = null;
                console.log("Sleeping Status එක සාර්ථකව මැකුවා.");
            }
        } catch (err) {
            console.error("Delete Error: ", err);
        }
    }, {
        timezone: "Asia/Colombo"
    });

    // --- 3. ඔබ දාන ඕනෑම Status එකකට Auto-Caption + Delete ---
    sock.ev.on('messages.upsert', async (m) => {
        const msg = m.messages[0];
        if (!msg.message || msg.key.remoteJid !== 'status@broadcast') return;
        
        const myJid = sock.user.id.split(':')[0] + '@s.whatsapp.net';
        if (msg.key.participant !== myJid) return;

        const userCaption = msg.message.imageMessage?.caption || msg.message.videoMessage?.caption || "";
        
        // අපේ Caption එක දැනටමත් තිබේ නම් හෝ Sleeping Mode එකේ caption එක නම් නතර කරන්න
        if (userCaption.includes("ꜱᴇɴᴜᴢ") || userCaption.includes("Sleeping Mode")) return;

        try {
            const type = Object.keys(msg.message)[0];
            if (type === 'imageMessage' || type === 'videoMessage') {
                const stream = await downloadContentFromMessage(msg.message[type], type === 'imageMessage' ? 'image' : 'video');
                let buffer = Buffer.from([]);
                for await(const chunk of stream) { buffer = Buffer.concat([buffer, chunk]); }

                // මුල් එක මැකීම
                await sock.sendMessage('status@broadcast', { delete: msg.key });
                await delay(1500);

                // අලුත් එක පල කිරීම
                const finalCaption = userCaption ? `${userCaption}\n${mainCaption}` : mainCaption;
                await sock.sendMessage('status@broadcast', {
                    [type === 'imageMessage' ? 'image' : 'video']: buffer,
                    caption: finalCaption
                }, { statusJidList: [] });
            }
        } catch (e) { console.error("Auto-Caption Error: ", e); }
    });

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'close') {
            const shouldReconnect = lastDisconnect.error?.output?.statusCode !== disconnectReason.loggedOut;
            if (shouldReconnect) startSenuzBot();
        } else if (connection === 'open') {
            console.log('Senuz Super Bot Active & Scheduled!');
        }
    });
}

startSenuzBot();
