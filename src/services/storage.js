const fs = require('fs');
const path = require('path');

module.exports = {
  // Initialize storage service
  initialize(fastify) {
    // Create upload directory if it doesn't exist
    const uploadDir = process.env.UPLOAD_PATH || './uploads';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
      fastify.log.info(`Created upload directory: ${uploadDir}`);
    }
  },

  // Calculate storage usage for a user
  async calculateStorageUsage(userId, fastify) {
    try {
      const File = fastify.mongoose.model('File');
      const result = await File.aggregate([
        { $match: { owner: userId } },
        { $group: { _id: null, total: { $sum: '$size' } } }
      ]);
      
      return result.length > 0 ? result[0].total : 0;
    } catch (error) {
      fastify.log.error('Error calculating storage usage:', error);
      return 0;
    }
  },

  // Clean up orphaned files
  async cleanupOrphanedFiles(fastify) {
    try {
      const File = fastify.mongoose.model('File');
      const files = await File.find();
      
      for (const file of files) {
        if (!fs.existsSync(file.path)) {
          await File.findByIdAndDelete(file._id);
          fastify.log.info(`Removed orphaned file record: ${file._id}`);
        }
      }
    } catch (error) {
      fastify.log.error('Error cleaning up orphaned files:', error);
    }
  }
};