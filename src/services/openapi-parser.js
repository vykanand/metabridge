import yaml from 'js-yaml';

/**
 * OpenAPI Parser Service
 * Parses OpenAPI JSON/YAML specs into normalized schema objects
 */
export class OpenAPIParser {
  /**
   * Parse OpenAPI spec from JSON or YAML string
   */
  parse(specContent, format = 'json') {
    try {
      const spec = format === 'yaml' ? yaml.load(specContent) : JSON.parse(specContent);
      return this.normalize(spec);
    } catch (error) {
      throw new Error(`Failed to parse OpenAPI spec: ${error.message}`);
    }
  }

  /**
   * Normalize OpenAPI spec to standard structure
   */
  normalize(spec) {
    const paths = spec.paths || {};
    const components = spec.components || spec.definitions || {};

    const endpoints = Object.entries(paths).map(([path, methods]) => {
      return Object.entries(methods).map(([method, details]) => ({
        path,
        method: method.toUpperCase(),
        operationId: details.operationId,
        summary: details.summary,
        description: details.description,
        requestBody: this.extractSchema(details.requestBody),
        responses: this.extractResponses(details.responses),
        parameters: details.parameters || []
      }));
    }).flat();

    const schemas = this.extractSchemas(components);

    return {
      info: spec.info || {},
      endpoints,
      schemas,
      raw: spec
    };
  }

  /**
   * Extract schema from request body
   */
  extractSchema(requestBody) {
    if (!requestBody) return null;
    const content = requestBody.content;
    if (!content) return null;
    const jsonContent = content['application/json'] || content['*/*'];
    return jsonContent?.schema || null;
  }

  /**
   * Extract response schemas
   */
  extractResponses(responses) {
    if (!responses) return {};
    return Object.entries(responses).reduce((acc, [code, details]) => {
      const content = details.content;
      const jsonContent = content?.['application/json'] || content?.['*/*'];
      acc[code] = {
        description: details.description,
        schema: jsonContent?.schema || null
      };
      return acc;
    }, {});
  }

  /**
   * Extract all schemas from components
   */
  extractSchemas(components) {
    const schemas = components.schemas || components;
    return Object.entries(schemas).map(([name, schema]) => ({
      name,
      ...schema,
      fields: this.extractFields(schema)
    }));
  }

  /**
   * Extract fields from schema
   */
  extractFields(schema) {
    const properties = schema.properties || {};
    return Object.entries(properties).map(([name, field]) => ({
      name,
      type: field.type,
      description: field.description,
      example: field.example,
      required: schema.required?.includes(name) || false
    }));
  }
}

export default new OpenAPIParser();
