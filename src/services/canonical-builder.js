/**
 * Canonical Model Builder
 * Creates unified canonical schemas from mappings
 */
export class CanonicalBuilder {
  /**
   * Build canonical model from mappings
   */
  buildCanonical(mappings, sourceSchema, targetSchema) {
    const canonicalFields = new Map();
    const fieldTypes = new Map();

    // Collect all unique fields from mappings
    mappings.forEach(mapping => {
      const sourceName = this.extractFieldName(mapping.from);
      const targetName = this.extractFieldName(mapping.to);
      
      // Use the more descriptive name
      const canonicalName = this.selectCanonicalName(sourceName, targetName);
      
      if (!canonicalFields.has(canonicalName)) {
        canonicalFields.set(canonicalName, {
          name: canonicalName,
          sourceField: mapping.from,
          targetField: mapping.to,
          type: this.selectType(mapping.sourceType, mapping.targetType),
          confidence: mapping.confidence
        });
      }
    });

    // Generate canonical schema
    const canonicalSchema = {
      name: this.generateCanonicalName(sourceSchema.name, targetSchema.name),
      fields: Array.from(canonicalFields.values()).map(f => ({
        name: f.name,
        type: f.type,
        description: `Canonical field mapping ${f.sourceField} ↔ ${f.targetField}`
      })),
      mappings: mappings
    };

    return canonicalSchema;
  }

  /**
   * Extract field name from full path
   */
  extractFieldName(fullPath) {
    const parts = fullPath.split('.');
    return parts[parts.length - 1];
  }

  /**
   * Select canonical name (prefer longer, more descriptive)
   */
  selectCanonicalName(nameA, nameB) {
    if (nameA === nameB) return nameA;
    return nameA.length > nameB.length ? nameA : nameB;
  }

  /**
   * Select canonical type (prefer more specific)
   */
  selectType(typeA, typeB) {
    if (typeA === typeB) return typeA;
    if (typeA === 'any') return typeB;
    if (typeB === 'any') return typeA;
    return typeA; // Default to source type
  }

  /**
   * Generate canonical schema name
   */
  generateCanonicalName(nameA, nameB) {
    const cleanA = nameA.replace(/\s+/g, '').replace(/API$/i, '');
    const cleanB = nameB.replace(/\s+/g, '').replace(/API$/i, '');
    return `Canonical${cleanA}${cleanB}`;
  }

  /**
   * Transform source data to canonical format
   */
  transformToCanonical(data, canonicalSchema) {
    const result = {};
    
    canonicalSchema.fields.forEach(field => {
      const mapping = canonicalSchema.mappings.find(
        m => m.to.includes(field.name) || m.from.includes(field.name)
      );
      
      if (mapping) {
        const sourcePath = mapping.from.split('.');
        let value = data;
        
        // Navigate nested path
        for (const key of sourcePath) {
          value = value?.[key];
          if (value === undefined) break;
        }
        
        if (value !== undefined) {
          result[field.name] = this.applyTransform(value, mapping.transformFunction);
        }
      }
    });
    
    return result;
  }

  /**
   * Transform canonical data to target format
   */
  transformToTarget(canonicalData, canonicalSchema) {
    const result = {};
    
    canonicalSchema.mappings.forEach(mapping => {
      const canonicalName = this.extractFieldName(mapping.to);
      const value = canonicalData[canonicalName];
      
      if (value !== undefined) {
        const targetPath = mapping.to.split('.');
        let current = result;
        
        // Build nested structure
        for (let i = 0; i < targetPath.length - 1; i++) {
          current[targetPath[i]] = current[targetPath[i]] || {};
          current = current[targetPath[i]];
        }
        
        current[targetPath[targetPath.length - 1]] = 
          this.applyTransform(value, mapping.transformFunction);
      }
    });
    
    return result;
  }

  /**
   * Apply transformation function
   */
  applyTransform(value, transformFn) {
    if (!transformFn) return value;
    
    const transforms = {
      'parseInt': (v) => parseInt(v, 10),
      'String': (v) => String(v),
      'Number': (v) => Number(v),
      'Boolean': (v) => Boolean(v)
    };
    
    return transforms[transformFn] ? transforms[transformFn](value) : value;
  }
}

export default new CanonicalBuilder();
