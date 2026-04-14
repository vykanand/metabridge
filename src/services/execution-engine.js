import axios from 'axios';

/**
 * Execution Runtime Engine
 * Handles API requests, transformations, retries, and authentication
 */
export class ExecutionEngine {
  constructor() {
    this.httpClient = axios.create({
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json'
      }
    });
  }

  /**
   * Execute integration: source → canonical → target
   */
  async execute(integration, sourceData, canonicalBuilder) {
    try {
      // Step 1: Transform source to canonical
      const canonicalData = canonicalBuilder.transformToCanonical(
        sourceData,
        integration.canonicalSchema
      );

      // Step 2: Transform canonical to target format
      const targetData = canonicalBuilder.transformToTarget(
        canonicalData,
        integration.canonicalSchema
      );

      // Step 3: Execute target API call
      const response = await this.callTargetAPI(
        integration.targetEndpoint,
        targetData,
        integration.targetConfig
      );

      // Step 4: Transform response back to canonical (optional)
      const canonicalResponse = this.transformResponse(
        response.data,
        integration.canonicalSchema
      );

      return {
        success: true,
        data: canonicalResponse,
        rawResponse: response.data,
        statusCode: response.status
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        statusCode: error.response?.status
      };
    }
  }

  /**
   * Call target API with retry logic
   */
  async callTargetAPI(endpoint, data, config = {}) {
    const maxRetries = config.maxRetries || 3;
    const retryDelay = config.retryDelay || 1000;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        const response = await this.httpClient({
          method: config.method || 'POST',
          url: endpoint,
          data: data,
          headers: {
            ...config.headers,
            'Authorization': config.auth ? this.buildAuth(config.auth) : undefined
          },
          params: config.params
        });
        return response;
      } catch (error) {
        if (attempt === maxRetries - 1) throw error;
        if (error.response?.status >= 500 || error.code === 'ECONNRESET') {
          await this.sleep(retryDelay * (attempt + 1));
        } else {
          throw error;
        }
      }
    }
  }

  /**
   * Build authentication header
   */
  buildAuth(authConfig) {
    switch (authConfig.type) {
      case 'bearer':
        return `Bearer ${authConfig.token}`;
      case 'basic':
        const credentials = Buffer.from(
          `${authConfig.username}:${authConfig.password}`
        ).toString('base64');
        return `Basic ${credentials}`;
      case 'apikey':
        return authConfig.token;
      default:
        return authConfig.token;
    }
  }

  /**
   * Transform API response to canonical format
   */
  transformResponse(responseData, canonicalSchema) {
    // Simplified response transformation
    // In production, would use reverse mappings
    return responseData;
  }

  /**
   * Sleep utility for retry delays
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Validate data against schema
   */
  validateSchema(data, schema) {
    const errors = [];
    
    schema.fields.forEach(field => {
      if (field.required && data[field.name] === undefined) {
        errors.push(`Missing required field: ${field.name}`);
      }
      if (data[field.name] !== undefined) {
        if (!this.validateType(data[field.name], field.type)) {
          errors.push(`Type mismatch for ${field.name}: expected ${field.type}`);
        }
      }
    });
    
    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Validate data type
   */
  validateType(value, type) {
    switch (type) {
      case 'string':
        return typeof value === 'string';
      case 'number':
        return typeof value === 'number';
      case 'boolean':
        return typeof value === 'boolean';
      case 'array':
        return Array.isArray(value);
      case 'object':
        return typeof value === 'object' && value !== null && !Array.isArray(value);
      default:
        return true;
    }
  }
}

export default new ExecutionEngine();
