/**
 * Schema Normalization Engine
 * Converts API schemas into normalized, comparable format
 */
export class SchemaNormalizer {
  /**
   * Normalize a parsed OpenAPI schema
   */
  normalize(parsedSchema) {
    return {
      apiId: this.generateId(),
      name: parsedSchema.info?.title || 'Unknown API',
      version: parsedSchema.info?.version,
      endpoints: this.normalizeEndpoints(parsedSchema.endpoints),
      schemas: this.normalizeSchemas(parsedSchema.schemas),
      fieldIndex: this.buildFieldIndex(parsedSchema.schemas)
    };
  }

  /**
   * Generate unique API ID
   */
  generateId() {
    return `api_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Normalize endpoints
   */
  normalizeEndpoints(endpoints) {
    return endpoints.map(ep => ({
      path: ep.path,
      method: ep.method,
      operationId: ep.operationId,
      requestFields: this.extractFieldsFromSchema(ep.requestBody),
      responseFields: this.extractFieldsFromSchema(ep.responses?.['200']?.schema)
    }));
  }

  /**
   * Normalize schemas
   */
  normalizeSchemas(schemas) {
    return schemas.map(schema => ({
      name: schema.name,
      fields: schema.fields.map(field => ({
        name: field.name,
        type: this.normalizeType(field.type),
        description: field.description || '',
        required: field.required
      }))
    }));
  }

  /**
   * Extract fields from schema object
   */
  extractFieldsFromSchema(schema) {
    if (!schema || !schema.properties) return [];
    return Object.entries(schema.properties).map(([name, field]) => ({
      name,
      type: this.normalizeType(field.type),
      description: field.description || ''
    }));
  }

  /**
   * Normalize field type
   */
  normalizeType(type) {
    const typeMap = {
      'integer': 'number',
      'long': 'number',
      'float': 'number',
      'double': 'number',
      'string': 'string',
      'boolean': 'boolean',
      'array': 'array',
      'object': 'object'
    };
    return typeMap[type] || type || 'any';
  }

  /**
   * Build field index for semantic matching
   */
  buildFieldIndex(schemas) {
    const index = {};
    schemas.forEach(schema => {
      schema.fields.forEach(field => {
        const key = `${schema.name}.${field.name}`;
        index[key] = {
          name: field.name,
          type: field.type,
          description: field.description,
          context: schema.name
        };
      });
    });
    return index;
  }
}

export default new SchemaNormalizer();
