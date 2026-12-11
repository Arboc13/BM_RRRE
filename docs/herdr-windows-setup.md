# Connecting our Windows laptops with herdr over Tailscale

**How it works:** each of us runs herdr on our own laptop, and our agents run there. To watch a teammate's herdr, you connect to their laptop with **SSH over Tailscale**: `herdr --remote <them>`. herdr has no network port of its own. Remote access is SSH only.

> **Trust note:** SSH access to a teammate's laptop gives you a full shell as them. Only add keys of people on the team, only allow connections from Tailscale, and remove the keys after the hackathon (step 7).

Everyone does steps 1–6. Run commands in **PowerShell** unless a step says *Admin PowerShell* (right-click PowerShell, then "Run as administrator").

---

## 1. Tailscale

1. Install Tailscale from https://tailscale.com/download/windows and sign in.
2. Everyone must be in the **same tailnet**. The tailnet owner invites the others: admin console → Users → Invite.
3. Check you can see everyone:
   ```powershell
   tailscale status
   ```
   The second column is each laptop's MagicDNS name (e.g. `matei-laptop`). Share yours in the team chat.
4. During the hackathon, stop your laptop from sleeping while it's plugged in (Settings → System → Power). A sleeping laptop disappears from the tailnet.

> Tailscale's own "Tailscale SSH" feature doesn't run on Windows, so we use Windows' built-in OpenSSH server instead.

## 2. Install herdr

```powershell
powershell -ExecutionPolicy Bypass -c "irm https://herdr.dev/install.ps1 | iex"
```
If antivirus/endpoint security blocks that, use:
```powershell
curl.exe -fsSLo install.cmd https://herdr.dev/install.cmd; .\install.cmd; del install.cmd
```
Open a new terminal and run `herdr` to check it works. The binary isn't code-signed, so SmartScreen may warn you once.
Windows on ARM (Snapdragon) laptops are only "best effort". If one fails, tell the team.

## 3. Turn on the OpenSSH server (so teammates can connect to you)

*Admin PowerShell:*
```powershell
Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0
Start-Service sshd
Set-Service -Name sshd -StartupType Automatic

# Accept SSH only from Tailscale addresses, not from café/hackathon Wi-Fi
Disable-NetFirewallRule -Name OpenSSH-Server-In-TCP -ErrorAction SilentlyContinue
New-NetFirewallRule -Name sshd-tailscale -DisplayName "OpenSSH (Tailscale only)" `
  -Direction Inbound -Protocol TCP -LocalPort 22 -RemoteAddress 100.64.0.0/10 -Action Allow
```

## 4. Make your SSH key and share the public half

*Normal PowerShell:*
```powershell
ssh-keygen -t ed25519            # press Enter for defaults; set a passphrase if you like
Get-Content $env:USERPROFILE\.ssh\id_ed25519.pub
```
Post that **one `.pub` line** in the team chat. Never share `id_ed25519`, the file without `.pub`: that's your private key.

Start the SSH agent so herdr can use your key without asking for it every time (*Admin PowerShell* for the first two lines):
```powershell
Get-Service ssh-agent | Set-Service -StartupType Automatic
Start-Service ssh-agent
ssh-add                          # normal PowerShell
```

## 5. Authorize your teammates' keys on your laptop

First, check whether your account is an administrator (most personal laptops are):
```powershell
net localgroup administrators    # is your username in the list?
```

**If you ARE an admin** (*Admin PowerShell*). Windows ignores your personal `authorized_keys` for admins and uses this file instead:
```powershell
$f = "C:\ProgramData\ssh\administrators_authorized_keys"
Add-Content -Path $f -Value "ssh-ed25519 AAAA...teammate1"
Add-Content -Path $f -Value "ssh-ed25519 AAAA...teammate2"
icacls.exe $f /inheritance:r /grant "Administrators:F" /grant "SYSTEM:F"
```

**If you are NOT an admin** (normal PowerShell):
```powershell
Add-Content -Path $env:USERPROFILE\.ssh\authorized_keys -Value "ssh-ed25519 AAAA...teammate1"
```

Post your Windows username in the team chat too:
```powershell
$env:USERNAME
```

Once you've checked a teammate can connect with their key (step 6), turn off password logins. *Admin PowerShell:* open `C:\ProgramData\ssh\sshd_config`, set `PasswordAuthentication no`, then `Restart-Service sshd`.

## 6. Add teammates as herdr machines

Create or edit `C:\Users\<you>\.ssh\config` and add one block per teammate:
```
Host matei
    HostName matei-laptop      # their Tailscale name from `tailscale status`
    User matei                 # their Windows username ($env:USERNAME)
```

Test plain SSH first. It should log you in to a prompt on their laptop. Type `exit` to leave.
```powershell
ssh matei
```

Then connect with herdr:
```powershell
herdr --remote matei                         # one-off attach
herdr machine add matei --label "Matei"      # or save it
herdr machine list
herdr machine status
```

Useful keys and commands:
- `ctrl+b q`: detach. The agents keep running on that laptop.
- `herdr session list`: list sessions on your own laptop.
- Several people can look at the same herdr at once, and each can view a different tab.

**Etiquette (from AGENTS.md §8):** look, don't type. Only drive your own agent's panes.

## 7. After the hackathon

- Remove the teammates' key lines from `administrators_authorized_keys` (or `authorized_keys`).
- Stop SSH, or remove it entirely (*Admin PowerShell*):
  ```powershell
  Stop-Service sshd; Set-Service sshd -StartupType Disabled
  Remove-NetFirewallRule -Name sshd-tailscale
  ```

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `ssh: connect ... timed out` | Is their laptop awake and in `tailscale status`? Is `sshd` running (`Get-Service sshd`)? Is the firewall rule from step 3 there? |
| `Permission denied (publickey)` | Admin users: is the key in `C:\ProgramData\ssh\administrators_authorized_keys`, and did you run the `icacls` line? Is the username exact? |
| SSH works, but `herdr --remote` fails or hangs | Run `ssh-add` first. If it still fails, add `[remote]` / `manage_ssh_config = false` to `%APPDATA%\herdr\config.toml` and try again. herdr's default SSH handling uses a feature Windows OpenSSH may not support (this is a guess, not documented). |
| `herdr terminal attach` doesn't work | It isn't supported on native Windows. Use `herdr --remote` instead. |

Docs: https://herdr.dev/docs/windows-beta/ · https://herdr.dev/docs/connecting-machines/ · https://herdr.dev/docs/persistence-remote/
