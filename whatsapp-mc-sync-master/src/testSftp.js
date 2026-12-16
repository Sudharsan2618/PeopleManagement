const SftpClient = require("ssh2-sftp-client");
const path = require("path");
require("dotenv").config({
    path: path.resolve(__dirname, "../.env")
});

const sftp = new SftpClient();

async function testSftp() {
    try {
        console.log("Connecting to Marketing Cloud SFTP...");

        await sftp.connect({
            host: process.env.MC_SFTP_HOST,
            port: Number(process.env.MC_SFTP_PORT || 22),
            username: process.env.MC_SFTP_USERNAME,
            password: process.env.MC_SFTP_PASSWORD,
            readyTimeout: 60000,
            algorithms: {
                serverHostKey: [
                    "ssh-rsa",
                    "ssh-dss",
                    "ecdsa-sha2-nistp256",
                    "ecdsa-sha2-nistp384",
                    "ecdsa-sha2-nistp521",
                    "rsa-sha2-512",
                    "rsa-sha2-256"
                ]
            }
        });

        console.log("SUCCESS: SFTP connection established.");

        console.log("\nAvailable root folders:");
        const folders = await sftp.list("/");

        folders.forEach(folder => {
            console.log(
                `${folder.type === "d" ? "[DIR]" : "[FILE]"} ${folder.name}`
            );
        });

        const exportPath = process.env.MC_SFTP_REMOTE_DIR || "/Export";

        console.log(`\nChecking export folder: ${exportPath}`);

        const files = await sftp.list(exportPath);

        if (files.length === 0) {
            console.log("Export folder is currently empty.");
        } else {
            files.forEach(file => {
                console.log(
                    `${file.name} | ${file.type} | ${file.size} bytes`
                );
            });
        }

    } catch (error) {
        console.error("SFTP TEST FAILED:", error.message);
    } finally {
        await sftp.end().catch(() => {});
    }
}

testSftp();
