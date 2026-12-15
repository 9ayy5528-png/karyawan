#!/usr/bin/env node
/*
 * Alat reset kata sandi karyawan Database FB (khusus admin, jalan di komputer admin).
 *
 * Cara pakai:
 *   1. Taruh file serviceAccountKey.json di folder yang sama dengan file ini.
 *      Ambil dari Firebase Console > Project settings > Service accounts >
 *      Generate new private key. JANGAN bagikan file itu ke siapa pun dan
 *      JANGAN upload ke hosting/GitHub/chat.
 *   2. Sekali saja: npm install
 *   3. Setiap reset: node reset-kata-sandi.js
 *
 * Alat ini mengganti kata sandi akun yang sudah ada (uid tetap), jadi data
 * dan progres karyawan di Realtime Database tidak berubah. Kata sandi lama
 * tidak bisa dan tidak perlu diketahui. Sesi login lama karyawan dicabut,
 * jadi karyawan harus masuk lagi dengan kata sandi baru.
 */
"use strict";

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const readline = require("readline");

const PROJECT_ID = "fbkaryawan";
const DOMAIN_USERNAME = "fbapp.local";

function bantuan() {
  console.log([
    "Alat reset kata sandi karyawan Database FB",
    "",
    "Cara pakai:",
    "  node reset-kata-sandi.js            reset interaktif (disarankan)",
    "  node reset-kata-sandi.js <username> reset username tertentu, kata sandi ditanya",
    "",
    "Syarat: file serviceAccountKey.json ada di folder ini",
    "(Firebase Console > Project settings > Service accounts >",
    "Generate new private key). Jangan bagikan file itu ke siapa pun."
  ].join("\n"));
}

function cariServiceAccount() {
  const kandidat = [
    process.env.FIREBASE_SERVICE_ACCOUNT,
    process.env.GOOGLE_APPLICATION_CREDENTIALS,
    path.join(__dirname, "serviceAccountKey.json"),
    path.join(process.cwd(), "serviceAccountKey.json")
  ].filter(Boolean);
  for (const p of kandidat) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function tanya(rl, teks) {
  return new Promise(resolve => rl.question(teks, jawab => resolve(jawab)));
}

/* Tanya kata sandi tanpa menampilkannya di layar. */
function tanyaSandi(teks) {
  return new Promise(resolve => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true
    });
    rl.stdoutMuted = true;
    rl._writeToOutput = function (tulis) {
      if (!rl.stdoutMuted) rl.output.write(tulis);
    };
    rl.question(teks, jawab => {
      rl.close();
      process.stdout.write("\n");
      resolve(jawab);
    });
  });
}

function buatKataSandiSementara() {
  const huruf = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  let hasil = "";
  const acak = crypto.randomBytes(12);
  for (let i = 0; i < 12; i++) hasil += huruf[acak[i] % huruf.length];
  return hasil;
}

async function utama() {
  const argumen = process.argv.slice(2);
  if (argumen.includes("--help") || argumen.includes("-h")) {
    bantuan();
    return;
  }

  const jalurKunci = cariServiceAccount();
  if (!jalurKunci) {
    console.error("File serviceAccountKey.json tidak ditemukan di folder ini.");
    console.error("");
    console.error("Ambil dulu di Firebase Console:");
    console.error("  Project settings (ikon roda gigi) > Service accounts >");
    console.error("  Generate new private key");
    console.error("Simpan file JSON-nya di folder ini dengan nama");
    console.error("serviceAccountKey.json, lalu jalankan lagi.");
    console.error("");
    console.error("PENTING: file itu kunci penuh project Firebase.");
    console.error("Jangan dikirim ke chat, jangan di-upload ke hosting/GitHub.");
    process.exitCode = 1;
    return;
  }

  let serviceAccount;
  try {
    serviceAccount = JSON.parse(fs.readFileSync(jalurKunci, "utf8"));
  } catch (err) {
    console.error("File serviceAccountKey.json tidak bisa dibaca sebagai JSON.");
    console.error("Unduh ulang dari Firebase Console > Project settings > Service accounts.");
    process.exitCode = 1;
    return;
  }
  if (serviceAccount.project_id && serviceAccount.project_id !== PROJECT_ID) {
    console.error("Service account ini untuk project \"" + serviceAccount.project_id +
      "\", bukan \"" + PROJECT_ID + "\".");
    console.error("Pakai service account dari project fbkaryawan.");
    process.exitCode = 1;
    return;
  }

  let admin;
  try {
    admin = require("firebase-admin");
  } catch (err) {
    console.error("Paket firebase-admin belum terpasang.");
    console.error("Jalankan dulu di folder ini: npm install");
    process.exitCode = 1;
    return;
  }
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
  const auth = admin.auth();

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  let username = (argumen[0] || "").trim().toLowerCase();
  if (!username) {
    username = (await tanya(rl, "Username karyawan yang kata sandinya direset: "))
      .trim().toLowerCase();
  }
  if (!/^[a-z0-9._]+$/.test(username)) {
    rl.close();
    console.error("Username hanya boleh huruf kecil, angka, titik, dan garis bawah.");
    process.exitCode = 1;
    return;
  }
  const email = username + "@" + DOMAIN_USERNAME;

  let pengguna;
  try {
    pengguna = await auth.getUserByEmail(email);
  } catch (err) {
    rl.close();
    if (err && err.code === "auth/user-not-found") {
      console.error("Akun dengan username \"" + username + "\" tidak ditemukan.");
      console.error("Periksa lagi username-nya, atau karyawan belum pernah daftar.");
    } else {
      console.error("Gagal mencari akun: " + (err && err.message ? err.message : err));
    }
    process.exitCode = 1;
    return;
  }

  console.log("");
  console.log("Akun ditemukan:");
  console.log("  Username      : " + username);
  console.log("  Email internal: " + pengguna.email);
  console.log("  UID           : " + pengguna.uid);
  if (pengguna.metadata && pengguna.metadata.creationTime) {
    console.log("  Dibuat        : " + pengguna.metadata.creationTime);
  }
  if (pengguna.metadata && pengguna.metadata.lastSignInTime) {
    console.log("  Terakhir masuk: " + pengguna.metadata.lastSignInTime);
  }
  if (username === "admin") {
    console.log("");
    console.log("PERHATIAN: ini akun ADMIN. Kata sandi admin akan diganti.");
  }

  const konfirmasi = (await tanya(
    rl, "Reset kata sandi akun ini? Ketik username-nya untuk lanjut: "))
    .trim().toLowerCase();
  rl.close();
  if (konfirmasi !== username) {
    console.log("Dibatalkan. Tidak ada yang diubah.");
    return;
  }

  let kataSandiBaru = await tanyaSandi(
    "Kata sandi baru (kosongkan untuk dibuatkan kata sandi sementara): ");
  let dibuatkan = false;
  if (!kataSandiBaru) {
    kataSandiBaru = buatKataSandiSementara();
    dibuatkan = true;
  } else {
    if (kataSandiBaru.length < 6) {
      console.error("Kata sandi minimal 6 karakter. Tidak ada yang diubah.");
      process.exitCode = 1;
      return;
    }
    const ulangi = await tanyaSandi("Ulangi kata sandi baru: ");
    if (ulangi !== kataSandiBaru) {
      console.error("Ulangi kata sandi tidak sama. Tidak ada yang diubah.");
      process.exitCode = 1;
      return;
    }
  }

  await auth.updateUser(pengguna.uid, { password: kataSandiBaru });
  try {
    await auth.revokeRefreshTokens(pengguna.uid);
  } catch (err) {
    console.log("Catatan: sesi login lama gagal dicabut otomatis (" +
      (err && err.message ? err.message : err) + ").");
  }

  console.log("");
  console.log("Berhasil. Kata sandi username \"" + username + "\" sudah diganti.");
  console.log("Data dan progres karyawan tidak berubah.");
  console.log("Karyawan harus masuk lagi dengan kata sandi baru.");
  if (dibuatkan) {
    console.log("");
    console.log("Kata sandi sementara: " + kataSandiBaru);
    console.log("Berikan ke karyawan, lalu minta dia menggantinya.");
    console.log("Kata sandi ini tidak disimpan di mana pun oleh alat ini.");
  }
}

utama().catch(err => {
  console.error("Gagal: " + (err && err.message ? err.message : err));
  process.exitCode = 1;
});
