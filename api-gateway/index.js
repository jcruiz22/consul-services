import axios from "axios";
import express from "express";

const app = express();
const PORT = process.env.PORT || 4000;
const CONSUL_URL = process.env.USER_SERVICE_URL || "http://localhost:8500";

// Function to discover a service via Consul
async function discoverService(serviceName){
    try {
        const res = await axios.get(`${CONSUL_URL}/v1/catalog/service/${serviceName}`);
        const services = res.data;

        if (!services.length) throw new Error(`Service ${serviceName} not found`);

        // For simplicity, return the first service instance
        const service = services[0];
        return `http://${service.Address}:${service.ServicePort}`;
    }catch (err) {
        console.error(`Failed to reach service ${serviceName}:`);
        throw err;
    }
}

app.get("/api/:serviceName", async (req, res) => {
    const { serviceName } = req.params;

    try {
        const serviceUrl = await discoverService(serviceName);
        const response = await axios.get(serviceUrl);
        res.json(response.data);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.listen(PORT, () => {
    console.log(`API Gateway running on port ${PORT}`);
});

