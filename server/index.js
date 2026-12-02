import { createNetServer } from './netServer.js';
import { getLanIp } from './lanip.js';

const PORT = Number(process.env.WS_PORT || 8081);

createNetServer({ port: PORT });

const ip = getLanIp();
console.log('========================================');
console.log('  像素拳皇 Demo — 联机服务端已启动');
console.log(`  本机访问:   ws://localhost:${PORT}`);
console.log(`  局域网加入: ws://${ip}:${PORT}`);
console.log('  (前端 Vite 启动后会打印 http 局域网地址)');
console.log('========================================');