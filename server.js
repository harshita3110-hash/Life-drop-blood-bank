require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mysql = require("mysql2");
const path = require("path");

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// MySQL connection
const db = mysql.createConnection({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "lifedrop_user",
  password: process.env.DB_PASSWORD || "LifeDrop@123",
  database: process.env.DB_NAME || "lifedrop",
  port: Number(process.env.DB_PORT) || 3306


  
});

db.connect(err => {
  if (err) {
    console.log("❌ MySQL Error:", err.message);
    return;
  }

  console.log("✅ MySQL Connected");
});

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// =====================================
// LIFE DROP DASHBOARD STATISTICS API
// =====================================

app.get("/api/dashboard/stats", (req, res) => {

  const sql = `
    SELECT
      COUNT(CASE WHEN type = 'donor' THEN 1 END) AS totalDonors,

      COUNT(CASE WHEN type = 'patient' THEN 1 END) AS totalPatients,

      COUNT(CASE WHEN type = 'hospital' THEN 1 END) AS totalHospitals,

      COALESCE(
        SUM(
          CASE
            WHEN type = 'donor' AND status = 'accepted'
            THEN units
            ELSE 0
          END
        ), 0
      ) AS availableBloodUnits,

      COUNT(
        CASE
          WHEN type = 'patient' AND status = 'pending'
          THEN 1
        END
      ) AS pendingRequests,

      COUNT(
        CASE
          WHEN status = 'accepted'
          THEN 1
        END
      ) AS acceptedRecords,

      COUNT(
        CASE
          WHEN status = 'rejected'
          THEN 1
        END
      ) AS rejectedRecords

    FROM blood_locations
  `;

  db.query(sql, (err, results) => {

    if (err) {
      console.log("Dashboard Stats Error:", err.message);

      return res.status(500).json({
        error: "Unable to fetch dashboard statistics"
      });
    }

    res.json(results[0]);

  });

});


app.get("/api/locations", (req, res) => {
  db.query(
    "SELECT * FROM blood_locations ORDER BY id DESC",
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      res.json(rows);
    }
  );
});

app.post("/api/locations", (req, res) => {
  const d = req.body;

  const sql = `
    INSERT INTO blood_locations
    (name, type, blood_group, city, state, lat, lng, contact, email, units, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  db.query(
    sql,
    [
      d.name,
      d.type,
      d.blood_group,
      d.city,
      d.state,
      d.lat,
      d.lng,
      d.contact || "",
      d.email || "",
      d.units || 1,
      d.status || "pending"
    ],
    err => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      res.json({ message: "Saved successfully" });
    }
  );
});

app.put("/api/locations/:id", (req, res) => {
  const d = req.body;

  const sql = `
    UPDATE blood_locations
    SET name=?, type=?, blood_group=?, city=?, state=?, lat=?, lng=?, contact=?, email=?, units=?, status=?
    WHERE id=?
  `;

  db.query(
    sql,
    [
      d.name,
      d.type,
      d.blood_group,
      d.city,
      d.state,
      d.lat,
      d.lng,
      d.contact || "",
      d.email || "",
      d.units || 1,
      d.status || "pending",
      req.params.id
    ],
    err => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      res.json({ message: "Updated successfully" });
    }
  );
});

app.delete("/api/locations/:id", (req, res) => {
  db.query(
    "DELETE FROM blood_locations WHERE id = ?",
    [req.params.id],
    (err, result) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      if (result.affectedRows === 0) {
        return res.status(404).json({
          error: "Record not found"
        });
      }

      res.json({
        message: "Deleted successfully"
      });
    }
  );
});

app.patch("/api/locations/:id/status", (req, res) => {
  const { status } = req.body;
  const { id } = req.params;

  if (!["pending", "accepted", "rejected"].includes(status)) {
    return res.status(400).json({
      error: "Invalid status"
    });
  }

  db.query(
    "UPDATE blood_locations SET status = ? WHERE id = ?",
    [status, id],
    (err, result) => {
      if (err) {
        console.log("❌ Status update error:", err.message);

        return res.status(500).json({
          error: err.message
        });
      }

      if (result.affectedRows === 0) {
        return res.status(404).json({
          error: "Record not found"
        });
      }

      res.json({
        message: `Request marked as ${status}`
      });
    }
  );
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 Server running on port ${PORT}`);
});