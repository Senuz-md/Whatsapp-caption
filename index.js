const { 
    default: makeWASocket, 
    useMultiFileAuthState, 
    disconnectReason 
} = require("@whiskeysockets/baileys");
const cron = require('node-cron');
const axios = require('axios'); // පින්තූරය download කිරීමට

async function startSenuzBot() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info');
    const sock = makeWASocket({
        auth: state,
        printQRInTerminal: true
    });

    sock.ev.on('creds.update', saveCreds);

    // --- රෑ 12:00 ට Status එක පල කිරීම ---
    cron.schedule('0 0 * * *', async () => {
        console.log("Status එක පල කරමින්...");
        try {
            const imageUrl = 'https://files.catbox.moe/son5ys.jpg';
            const captionText = "> ᴘᴏᴡᴇʀᴅ ʙʏ┋© ꜱᴇɴᴜᴢ ⑉〆";

            // Image එක download කරගැනීම
            const response = await axios.get(imageUrl, { responseType: 'arraybuffer' });
            const buffer = Buffer.from(response.data, 'utf-8');

            await sock.sendMessage('status@broadcast', {
                image: buffer,
                caption: captionText
            }, { statusJidList: [] });

            console.log("Status එක සාර්ථකව පල කළා!");
        } catch (err) {
            console.error("Error: ", err);
        }
    });

    // --- උදේ 6:30 ට බොට් නවත්වනවා ---
    cron.schedule('30 6 * * *', () => {
        console.log("උදේ 6:30 යි. බොට් නවත්වනවා.");
        process.exit(); 
    });

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'close') {
            const shouldReconnect = lastDisconnect.error?.output?.statusCode !== disconnectReason.loggedOut;
            if (shouldReconnect) startSenuzBot();
        } else if (connection === 'open') {
            console.log('බොට් සාර්ථකව සම්බන්ධ වුණා!');
        }
    });
}

startSenuzBot();
