/**
 * PM2 Ecosystem Configuration File
 * 
 * This file configures PM2 process manager for the ProfFile backend.
 * 
 * Usage:
 *   pm2 start ecosystem.config.js
 *   pm2 reload ecosystem.config.js
 *   pm2 stop ecosystem.config.js
 * 
 * Cluster Mode: Runs multiple instances (CPUs - 1) for load balancing
 * Production Mode: Optimized for production with error handling and logging
 */

module.exports = {
  apps: [
    {
      // Application name
      name: 'proffile-backend',
      
      // Entry point
      script: './server.js',
      
      // Execution mode: 'cluster' or 'fork'
      // Cluster mode runs multiple instances for better performance
      exec_mode: 'cluster',
      
      // Number of instances
      // 'max' uses all available CPUs
      // Or specify a number, e.g., 2
      instances: 'max',
      
      // Auto restart if app crashes
      autorestart: true,
      
      // Watch for file changes (disable in production)
      watch: false,
      
      // Max memory restart threshold
      max_memory_restart: '1G',
      
      // Environment variables for production
      env_production: {
        NODE_ENV: 'production',
        PORT: 5000,
      },
      
      // Environment variables for development
      env_development: {
        NODE_ENV: 'development',
        PORT: 5000,
      },
      
      // Logging configuration
      error_file: './logs/pm2-error.log',
      out_file: './logs/pm2-out.log',
      log_file: './logs/pm2-combined.log',
      
      // Log date format
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      
      // Merge logs from all instances
      merge_logs: true,
      
      // Time to wait before force-killing process
      kill_timeout: 5000,
      
      // Wait for ready message before considering app as online
      wait_ready: false,
      
      // Delay between restarts (in milliseconds)
      restart_delay: 4000,
      
      // Maximum number of restarts within 1 minute before considering app as unstable
      max_restarts: 10,
      
      // Minimum uptime before considering app as stable (in milliseconds)
      min_uptime: 10000,
      
      // Listen timeout for graceful shutdown (in milliseconds)
      listen_timeout: 10000,
      
      // Shutdown timeout (in milliseconds)
      shutdown_with_message: false,
      
      // Application startup time (in milliseconds)
      // PM2 waits this time before considering app as crashed
      startup_timeout: 60000,
      
      // Cron pattern for forced restarts (optional)
      // Example: '0 0 * * *' - restart every day at midnight
      // cron_restart: '0 0 * * *',
      
      // Interpreter (default: node)
      interpreter: 'node',
      
      // Interpreter arguments
      // interpreter_args: '--max-old-space-size=4096',
      
      // Source map support
      source_map_support: false,
      
      // Enable instance var (process.env.NODE_APP_INSTANCE)
      instance_var: 'INSTANCE_ID',
      
      // Post update hook (after git pull)
      // post_update: ['npm install', 'echo Application updated'],
      
      // Pre-reload environment (before app reload)
      // pre_reload: 'echo Reloading application',
      
      // Post-reload environment (after app reload)
      // post_reload: 'echo Application reloaded',
      
      // Arguments passed to the script
      // args: '--arg1 value1 --arg2 value2',
      
      // Working directory
      // cwd: '/var/www/proffile/backend',
    },
  ],

  /**
   * Deployment configuration (optional)
   * 
   * This allows you to deploy via PM2 directly:
   *   pm2 deploy ecosystem.config.js production setup
   *   pm2 deploy ecosystem.config.js production
   */
  deploy: {
    production: {
      // SSH user
      user: 'proffile',
      
      // SSH host(s)
      host: ['your-server.com'],
      
      // SSH port
      // port: '22',
      
      // SSH key path
      // key: '~/.ssh/id_rsa',
      
      // Git repository
      ref: 'origin/main',
      repo: 'git@github.com:your-username/proffile.git',
      
      // Path on the server
      path: '/var/www/proffile',
      
      // Commands to execute before setup
      'pre-setup': 'apt-get update && apt-get install -y git',
      
      // Commands to execute after setup
      'post-setup': 'npm install',
      
      // Commands to execute before deploy
      'pre-deploy': 'git fetch --all',
      
      // Commands to execute after deploy
      'post-deploy': 'npm install && cd ../frontend && npm install && npm run build && pm2 reload ecosystem.config.js --env production',
      
      // Environment variables
      env: {
        NODE_ENV: 'production',
      },
    },
    
    staging: {
      user: 'proffile',
      host: ['staging-server.com'],
      ref: 'origin/develop',
      repo: 'git@github.com:your-username/proffile.git',
      path: '/var/www/proffile-staging',
      'post-deploy': 'npm install && cd ../frontend && npm install && npm run build && pm2 reload ecosystem.config.js --env staging',
      env: {
        NODE_ENV: 'staging',
      },
    },
  },
};

/**
 * PM2 Commands Cheat Sheet:
 * 
 * Start:
 *   pm2 start ecosystem.config.js --env production
 * 
 * Reload (zero-downtime):
 *   pm2 reload ecosystem.config.js
 * 
 * Restart:
 *   pm2 restart ecosystem.config.js
 * 
 * Stop:
 *   pm2 stop ecosystem.config.js
 * 
 * Delete:
 *   pm2 delete ecosystem.config.js
 * 
 * Status:
 *   pm2 status
 *   pm2 list
 * 
 * Logs:
 *   pm2 logs
 *   pm2 logs proffile-backend
 *   pm2 logs proffile-backend --lines 100
 *   pm2 logs proffile-backend --err
 * 
 * Monitoring:
 *   pm2 monit
 *   pm2 show proffile-backend
 * 
 * Save process list:
 *   pm2 save
 * 
 * Startup script:
 *   pm2 startup
 *   pm2 startup systemd -u proffile --hp /home/proffile
 * 
 * Flush logs:
 *   pm2 flush
 * 
 * Reload logs:
 *   pm2 reloadLogs
 */
