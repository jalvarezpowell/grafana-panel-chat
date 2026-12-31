// Jest setup provided by Grafana scaffolding
import './.config/jest-setup';

// Without MessageChannel, React falls back to setTimeout. With it, an open port keeps Jest from exiting.
delete globalThis.MessageChannel;
