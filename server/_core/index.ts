import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { startReminderScheduler } from "../notifications";
import { startRelaScheduler } from "../relaScheduler";
import { startRelaMaintenanceScheduler } from "../relaMaintenance";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  // OAuth callback under /api/oauth/callback
  registerOAuthRoutes(app);
  // File upload endpoint for email attachments
  app.post("/api/upload-attachment", async (req, res) => {
    try {
      const chunks: Buffer[] = [];
      req.on("data", (chunk: Buffer) => chunks.push(chunk));
      req.on("end", async () => {
        try {
          const body = Buffer.concat(chunks);
          // Parse multipart form data manually
          const contentType = req.headers["content-type"] || "";
          const boundary = contentType.split("boundary=")[1];
          if (!boundary) {
            res.status(400).json({ error: "No boundary found" });
            return;
          }
          const parts = body.toString("binary").split(`--${boundary}`);
          let fileBuffer: Buffer | null = null;
          let fileName = "attachment";
          let fileMime = "application/octet-stream";
          for (const part of parts) {
            if (part.includes("Content-Disposition") && part.includes('name="file"')) {
              const nameMatch = part.match(/filename="([^"]+)"/);
              if (nameMatch) fileName = nameMatch[1];
              const mimeMatch = part.match(/Content-Type:\s*([^\r\n]+)/);
              if (mimeMatch) fileMime = mimeMatch[1].trim();
              const headerEnd = part.indexOf("\r\n\r\n");
              if (headerEnd !== -1) {
                const fileContent = part.substring(headerEnd + 4).replace(/\r\n$/, "");
                fileBuffer = Buffer.from(fileContent, "binary");
              }
            }
          }
          if (!fileBuffer) {
            res.status(400).json({ error: "No file found" });
            return;
          }
          const { storagePut } = await import("../storage");
          const key = `email-attachments/${Date.now()}-${fileName}`;
          const { url } = await storagePut(key, fileBuffer, fileMime);
          res.json({ url, filename: fileName });
        } catch (err: any) {
          console.error("[Upload] Error:", err);
          res.status(500).json({ error: err.message });
        }
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
    // Start 24h reminder scheduler
    startReminderScheduler();
    startRelaScheduler();
    startRelaMaintenanceScheduler();
  });
}

startServer().catch(console.error);
