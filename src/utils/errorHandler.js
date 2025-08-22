module.exports = {
  // Custom error handler
  handleError(error, request, reply) {
    // Log the error
    request.log.error(error);
    
    // Custom error responses based on error type
    if (error.name === 'ValidationError') {
      return reply.status(400).send({
        error: 'Validation Error',
        details: error.errors
      });
    }
    
    if (error.name === 'CastError') {
      return reply.status(400).send({
        error: 'Invalid ID format'
      });
    }
    
    if (error.code === 11000) {
      return reply.status(409).send({
        error: 'Duplicate entry',
        details: 'This resource already exists'
      });
    }
    
    // Default error response
    reply.status(500).send({
      error: 'Internal Server Error',
      message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
    });
  }
};