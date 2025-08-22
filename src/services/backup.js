const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');

module.exports = {
  // Create database backup
  async createDatabaseBackup(fastify) {
    return new Promise((resolve, reject) => {
      const backupDir = process.env.BACKUP_PATH || './backups';
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupFile = path.join(backupDir, `backup-${timestamp}.gz`);
      
      // Create backup directory if it doesn't exist
      if (!fs.existsSync(backupDir)) {
        fs.mkdirSync(backupDir, { recursive: true });
      }
      
      // Use mongodump to create backup
      const command = `mongodump --uri="${process.env.MONGODB_URI}" --archive="${backupFile}" --gzip`;
      
      exec(command, (error, stdout, stderr) => {
        if (error) {
          fastify.log.error('Backup error:', error);
          reject(error);
        } else {
          fastify.log.info(`Backup created: ${backupFile}`);
          resolve(backupFile);
        }
      });
    });
  },

  // Restore database from backup
  async restoreDatabaseBackup(backupFile, fastify) {
    return new Promise((resolve, reject) => {
      // Use mongorestore to restore backup
      const command = `mongorestore --uri="${process.env.MONGODB_URI}" --archive="${backupFile}" --gzip --drop`;
      
      exec(command, (error, stdout, stderr) => {
        if (error) {
          fastify.log.error('Restore error:', error);
          reject(error);
        } else {
          fastify.log.info(`Backup restored: ${backupFile}`);
          resolve();
        }
      });
    });
  }
};