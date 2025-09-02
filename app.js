// app.js

const express = require("express");
const multer = require("multer");
const { Client, LocalAuth, MessageMedia } = require("whatsapp-web.js");
const qrcode = require("qrcode-terminal");

const app = express();
const port = 4002;

// Multer setup (upload folder)
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "./uploads");
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, file.fieldname + "-" + uniqueSuffix + ".jpg");
  },
});
const upload = multer({ storage: storage });

// WhatsApp Client
const client = new Client({
  authStrategy: new LocalAuth(),
  puppeteer: {
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  },
});

let isClientReady = false;

// Tampilkan QR di terminal
client.on("qr", (qr) => {
  console.clear();
  console.log("📲 Scan QR Code berikut untuk login WhatsApp:");
  qrcode.generate(qr, { small: true }); // tampilkan QR di terminal
});

// Status siap
client.on("ready", () => {
  console.log("✅ WhatsApp Client is ready!");
  isClientReady = true;
});

// Status disconnect
client.on("disconnected", () => {
  console.log("❌ WhatsApp Client is disconnected!");
  isClientReady = false;
});

client.initialize();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API Cek Status
app.get("/api/status", (req, res) => {
  if (isClientReady) {
    res.json({
      status: "connected",
      message: "WhatsApp client is ready",
    });
  } else {
    res.json({
      status: "disconnected",
      message: "WhatsApp client is not connected yet",
    });
  }
});

// API Kirim Pesan
app.post("/api/kirim", upload.single("gambar"), async (req, res) => {
  try {
    if (!req.body.nowa || !req.body.pesan) {
      return res.status(400).json({ error: "No WA dan Pesan wajib diisi" });
    }

    let number = req.body.nowa.replace(/\D/g, "") + "@c.us"; // format nomor
    let message = req.body.pesan;
    let options = {};

    if (req.file) {
      let gambar = MessageMedia.fromFilePath(req.file.path);
      options.caption = message;
      await client.sendMessage(number, gambar, options);
    } else {
      await client.sendMessage(number, message);
    }

    res.json({
      success: true,
      to: number,
      message,
      withMedia: !!req.file,
    });
  } catch (err) {
    console.error("Error sendMessage:", err);
    res.status(500).json({ error: err.message });
  }
});

app.listen(port, () => {
  console.log(`🚀 API server running on http://localhost:${port}`);
});
