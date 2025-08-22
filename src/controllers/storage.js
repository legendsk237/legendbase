const fs = require('fs');
const path = require('path');

module.exports = (fastify) => {
  return {
    // Upload a file
    uploadFile: async (request, reply) => {
      const session = await fastify.mongoose.startSession();
      session.startTransaction();
      
      try {
        const userId = request.user.id;
        const { projectId } = request.body;
        
        const Subscription = fastify.mongoose.model('Subscription');
        // Check subscription limits
        const subscription = await Subscription.findOne({
          user: userId,
          status: 'active',
          $or: [
            { expiresAt: { $exists: false } },
            { expiresAt: { $gt: new Date() } }
          ]
        });
        
        if (!subscription) {
          await session.abortTransaction();
          return reply.status(400).send({ error: 'No active subscription' });
        }
        
        const File = fastify.mongoose.model('File');
        // Check storage limit
        const totalStorage = await File.aggregate([
          { $match: { owner: userId } },
          { $group: { _id: null, total: { $sum: '$size' } } }
        ]);
        
        const currentStorage = totalStorage.length > 0 ? totalStorage[0].total : 0;
        const fileData = await request.file();
        const fileSize = fileData.file.bytesRead;
        
        if (currentStorage + fileSize > subscription.limits.storage) {
          await session.abortTransaction();
          return reply.status(400).send({ 
            error: `Storage limit exceeded. Maximum ${subscription.limits.storage} bytes allowed.` 
          });
        }
        
        // Create upload directory if it doesn't exist
        const uploadDir = process.env.UPLOAD_PATH || './uploads';
        if (!fs.existsSync(uploadDir)) {
          fs.mkdirSync(uploadDir, { recursive: true });
        }
        
        // Generate unique filename
        const fileExt = path.extname(fileData.filename);
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}${fileExt}`;
        const filePath = path.join(uploadDir, fileName);
        
        // Save file to disk
        const writeStream = fs.createWriteStream(filePath);
        await fileData.file.pipe(writeStream);
        
        // Create file record in database
        const file = new File({
          name: fileData.filename,
          path: filePath,
          size: fileSize,
          type: fileData.mimetype,
          owner: userId,
          project: projectId
        });
        
        await file.save({ session });
        await session.commitTransaction();
        
        reply.send({ 
          message: 'File uploaded successfully',
          file 
        });
        
      } catch (error) {
        await session.abortTransaction();
        fastify.log.error('Error uploading file:', error);
        reply.status(500).send({ error: 'Failed to upload file' });
      } finally {
        session.endSession();
      }
    },

    // Get user files
    getFiles: async (request, reply) => {
      try {
        const userId = request.user.id;
        const { projectId } = request.query;
        
        const File = fastify.mongoose.model('File');
        const query = { owner: userId };
        if (projectId) {
          query.project = projectId;
        }
        
        const files = await File.find(query).sort({ createdAt: -1 });
        reply.send({ files });
      } catch (error) {
        fastify.log.error('Error fetching files:', error);
        reply.status(500).send({ error: 'Failed to fetch files' });
      }
    },

    // Get a specific file
    getFile: async (request, reply) => {
      try {
        const userId = request.user.id;
        const fileId = request.params.id;
        
        const File = fastify.mongoose.model('File');
        const file = await File.findOne({ _id: fileId, owner: userId });
        if (!file) {
          return reply.status(404).send({ error: 'File not found' });
        }
        
        // Check if file exists on disk
        if (!fs.existsSync(file.path)) {
          return reply.status(404).send({ error: 'File not found on server' });
        }
        
        // Stream file to client
        reply.type(file.type);
        const stream = fs.createReadStream(file.path);
        reply.send(stream);
      } catch (error) {
        fastify.log.error('Error fetching file:', error);
        reply.status(500).send({ error: 'Failed to fetch file' });
      }
    },

    // Delete a file
    deleteFile: async (request, reply) => {
      try {
        const userId = request.user.id;
        const fileId = request.params.id;
        
        const File = fastify.mongoose.model('File');
        const file = await File.findOne({ _id: fileId, owner: userId });
        if (!file) {
          return reply.status(404).send({ error: 'File not found' });
        }
        
        // Delete file from disk
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
        
        // Delete file record from database
        await File.findByIdAndDelete(fileId);
        
        reply.send({ message: 'File deleted successfully' });
      } catch (error) {
        fastify.log.error('Error deleting file:', error);
        reply.status(500).send({ error: 'Failed to delete file' });
      }
    },

    // Create backup
    createBackup: async (request, reply) => {
      try {
        const userId = request.user.id;
        const { projectId } = request.body;
        
        // Implementation would depend on your backup strategy
        // This is a placeholder for backup functionality
        reply.send({ message: 'Backup functionality not implemented yet' });
      } catch (error) {
        fastify.log.error('Error creating backup:', error);
        reply.status(500).send({ error: 'Failed to create backup' });
      }
    },

    // Restore backup
    restoreBackup: async (request, reply) => {
      try {
        const userId = request.user.id;
        const { backupId } = request.body;
        
        // Implementation would depend on your backup strategy
        // This is a placeholder for restore functionality
        reply.send({ message: 'Restore functionality not implemented yet' });
      } catch (error) {
        fastify.log.error('Error restoring backup:', error);
        reply.status(500).send({ error: 'Failed to restore backup' });
      }
    }
  };
};