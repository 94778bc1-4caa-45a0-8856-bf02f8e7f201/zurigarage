import mysql from "mysql2/promise";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

async function run() {
  const conn = await mysql.createConnection(url);
  
  // Check if table exists
  const [rows] = await conn.execute(
    "SELECT COUNT(*) as cnt FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'inca_push_log'"
  );
  const exists = rows[0].cnt > 0;
  
  if (!exists) {
    console.log("Creating inca_push_log table...");
    await conn.execute(`CREATE TABLE inca_push_log (
      id int AUTO_INCREMENT NOT NULL,
      appointmentId int NOT NULL,
      customerName varchar(255) NOT NULL,
      licensePlate varchar(50) NOT NULL,
      serviceType enum('reifenmontage','raedermontage') NOT NULL,
      appointmentDate varchar(10) NOT NULL,
      timeSlot varchar(10) NOT NULL,
      success boolean NOT NULL DEFAULT false,
      httpStatus int NOT NULL DEFAULT 0,
      incaResponse varchar(50) NOT NULL DEFAULT '',
      errorMessage text,
      createdAt timestamp NOT NULL DEFAULT (now()),
      CONSTRAINT inca_push_log_id PRIMARY KEY(id)
    )`);
    console.log("Table created successfully.");
  } else {
    console.log("Table inca_push_log already exists.");
    // Check if httpStatus column exists
    const [cols] = await conn.execute(
      "SELECT COUNT(*) as cnt FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'inca_push_log' AND column_name = 'httpStatus'"
    );
    if (cols[0].cnt === 0) {
      console.log("Adding httpStatus column...");
      await conn.execute("ALTER TABLE inca_push_log ADD httpStatus int DEFAULT 0 NOT NULL");
      console.log("Column added successfully.");
    } else {
      console.log("httpStatus column already exists.");
    }
  }
  
  await conn.end();
  console.log("Migration complete.");
}

run().catch(err => {
  console.error("Migration failed:", err.message);
  process.exit(1);
});
