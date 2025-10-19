import express from "express";
import axios from "axios";

const app = express();
const PORT = process.env.PORT || 3001;
const serviceName = process.env.SERVICE_NAME || "service-b";

//endpoint
app.get("/", async (req, res) => {
  res.status(200).json({
    service: serviceName,
    timestamp: new Date().toISOString(),
    message: `Hello from ${serviceName}`,
  });
});

//register service with consul
async function registerService() {
  try {
    await axios.put(`http://localhost:8500/v1/agent/service/register`, {
      Name: serviceName,
      ID: serviceName,
      Address: "host.docker.internal",
      Port: PORT,
      Check: {
        HTTP: `http://host.docker.internal:${PORT}/`,
        Interval: "10s",
      },
    });
    console.log(`${serviceName} registered with Consul`);
  } catch (error) {
    console.error(`Error registering service with Consul: ${error.message}`);
  }
}

app.listen(PORT, async () => {
  console.log(`${serviceName} is running on port ${PORT}`);
  await registerService();
});

// Simple deregistration on SIGINT (Ctrl+C)
process.on("SIGINT", async () => {
  await axios.put(
    `http://localhost:8500/v1/agent/service/deregister/${serviceName}`
  );
  console.log(`🧹 Deregistered ${serviceName} from Consul`);
  process.exit();
});
