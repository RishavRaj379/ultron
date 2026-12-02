import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.rishavraj.ultron",
  appName: "ULTRON",
  webDir: "www",
  server: {
    url: process.env.ULTRON_URL || "https://ultron.rishav.tech",
    cleartext: false,
  },
  android: {
    backgroundColor: "#030408",
    allowMixedContent: false,
  },
};

export default config;
