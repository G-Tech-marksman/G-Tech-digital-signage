import { Client } from "ssh2";

const host = process.env.SSH_HOST || "192.168.1.71";
const username = process.env.SSH_USER || "marksma";
const password = process.env.SSH_PASS || "P@ssw0rd";

const remoteScript = String.raw`
set -euo pipefail
echo "==> Setting up SFTP user ftpupload"

if ! id ftpupload >/dev/null 2>&1; then
  sudo useradd -m -d /home/ftpupload -s /usr/sbin/nologin ftpupload
fi

echo 'ftpupload:P@ssw0rd' | sudo chpasswd

# Chroot-friendly layout: /home/ftpupload owned by root, writable uploads under it
sudo mkdir -p /home/ftpupload/uploads /home/ftpupload/signage
sudo chown root:root /home/ftpupload
sudo chmod 755 /home/ftpupload
sudo chown ftpupload:ftpupload /home/ftpupload/uploads /home/ftpupload/signage
sudo chmod 755 /home/ftpupload/uploads /home/ftpupload/signage

SSHD=/etc/ssh/sshd_config
MATCH_FILE=/etc/ssh/sshd_config.d/ftpupload.conf
sudo mkdir -p /etc/ssh/sshd_config.d

# Ensure Include is present
if ! grep -qE '^\s*Include\s+/etc/ssh/sshd_config\.d/\*\.conf' "$SSHD"; then
  echo 'Include /etc/ssh/sshd_config.d/*.conf' | sudo tee -a "$SSHD" >/dev/null
fi

sudo tee "$MATCH_FILE" >/dev/null <<'EOF'
Match User ftpupload
    ChrootDirectory /home/ftpupload
    ForceCommand internal-sftp
    PasswordAuthentication yes
    AllowTcpForwarding no
    X11Forwarding no
EOF

# Allow password auth globally if currently disabled (needed for this SFTP account)
if grep -qiE '^\s*PasswordAuthentication\s+no' "$SSHD"; then
  sudo sed -i 's/^\s*PasswordAuthentication\s\+no/PasswordAuthentication yes/I' "$SSHD"
fi

sudo sshd -t
if systemctl is-active --quiet ssh; then
  sudo systemctl reload ssh
elif systemctl is-active --quiet sshd; then
  sudo systemctl reload sshd
else
  sudo service ssh reload || sudo service sshd reload
fi

echo "SFTP_READY"
id ftpupload
ls -la /home/ftpupload
`;

function run() {
  return new Promise((resolve, reject) => {
    const conn = new Client();
    let out = "";
    conn
      .on("ready", () => {
        // Non-interactive sudo: try with password via stdin if needed
        const cmd = `echo '${password.replace(/'/g, `'\\''`)}' | sudo -S -p '' bash -lc ${JSON.stringify(remoteScript)}`;
        conn.exec(cmd, (err, stream) => {
          if (err) return reject(err);
          stream.on("data", (d) => {
            const s = d.toString();
            out += s;
            process.stdout.write(s);
          });
          stream.stderr.on("data", (d) => {
            const s = d.toString();
            out += s;
            process.stderr.write(s);
          });
          stream.on("close", (code) => {
            conn.end();
            if (code === 0 || out.includes("SFTP_READY")) resolve(out);
            else reject(new Error(`Remote exit ${code}`));
          });
        });
      })
      .on("error", reject)
      .connect({
        host,
        port: 22,
        username,
        password,
        readyTimeout: 20000,
        // Accept first-time host key for LAN bootstrap
        hostVerifier: () => true,
      });
  });
}

run()
  .then(() => {
    console.log("\nDone.");
    process.exit(0);
  })
  .catch((e) => {
    console.error("\nFAILED:", e.message);
    process.exit(1);
  });
