const cluster = require('cluster');
const path = require('path');

if (cluster.isPrimary) {
  let restartCount = 0;
  let lastRestartAt = null;

  console.log(`[Auto-Heal Supervisor] Primary PID ${process.pid} starting worker...`);

  const spawnWorker = () => {
    const worker = cluster.fork({
      AUTO_HEAL_RESTARTS: String(restartCount),
      LAST_HEAL_AT: lastRestartAt || ''
    });
    console.log(`[Auto-Heal Supervisor] Worker PID ${worker.process.pid} online.`);
  };

  spawnWorker();

  cluster.on('exit', (worker, code, signal) => {
    restartCount += 1;
    lastRestartAt = new Date().toISOString();
    console.error(
      `[Auto-Heal Supervisor] Worker PID ${worker.process.pid} exited (code=${code}, signal=${signal}). Auto-healing in 200ms (total heals: ${restartCount})...`
    );
    setTimeout(spawnWorker, 200);
  });
} else {
  require(path.join(__dirname, 'server.js'));
}
