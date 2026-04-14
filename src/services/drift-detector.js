/**
 * Drift Detection Service
 * Detects schema changes and integration breakages
 */
export class DriftDetector {
  /**
   * Compare two schemas and detect drift
   */
  detectDrift(oldSchema, newSchema) {
    const changes = {
      added: [],
      removed: [],
      modified: [],
      breakage: false
    };

    // Compare endpoints
    const endpointChanges = this.compareEndpoints(
      oldSchema.endpoints,
      newSchema.endpoints
    );
    changes.added.push(...endpointChanges.added);
    changes.removed.push(...endpointChanges.removed);
    changes.modified.push(...endpointChanges.modified);

    // Compare schemas
    const schemaChanges = this.compareSchemas(
      oldSchema.schemas,
      newSchema.schemas
    );
    changes.added.push(...schemaChanges.added);
    changes.removed.push(...schemaChanges.removed);
    changes.modified.push(...schemaChanges.modified);

    // Determine if breakage occurred
    changes.breakage = this.hasBreakingChanges(changes);

    return changes;
  }

  /**
   * Compare endpoints
   */
  compareEndpoints(oldEndpoints, newEndpoints) {
    const changes = { added: [], removed: [], modified: [] };
    const oldMap = this.endpointMap(oldEndpoints);
    const newMap = this.endpointMap(newEndpoints);

    // Find removed endpoints
    Object.keys(oldMap).forEach(key => {
      if (!newMap[key]) {
        changes.removed.push({
          type: 'endpoint',
          id: key,
          message: `Endpoint removed: ${key}`
        });
      }
    });

    // Find added endpoints
    Object.keys(newMap).forEach(key => {
      if (!oldMap[key]) {
        changes.added.push({
          type: 'endpoint',
          id: key,
          message: `Endpoint added: ${key}`
        });
      }
    });

    // Find modified endpoints
    Object.keys(oldMap).forEach(key => {
      if (newMap[key]) {
        const diff = this.compareEndpointFields(oldMap[key], newMap[key]);
        if (diff.length > 0) {
          changes.modified.push({
            type: 'endpoint',
            id: key,
            changes: diff
          });
        }
      }
    });

    return changes;
  }

  /**
   * Compare schemas
   */
  compareSchemas(oldSchemas, newSchemas) {
    const changes = { added: [], removed: [], modified: [] };
    const oldMap = this.schemaMap(oldSchemas);
    const newMap = this.schemaMap(newSchemas);

    // Find removed schemas
    Object.keys(oldMap).forEach(name => {
      if (!newMap[name]) {
        changes.removed.push({
          type: 'schema',
          name,
          message: `Schema removed: ${name}`
        });
      }
    });

    // Find added schemas
    Object.keys(newMap).forEach(name => {
      if (!oldMap[name]) {
        changes.added.push({
          type: 'schema',
          name,
          message: `Schema added: ${name}`
        });
      }
    });

    // Find modified schemas
    Object.keys(oldMap).forEach(name => {
      if (newMap[name]) {
        const diff = this.compareSchemaFields(oldMap[name], newMap[name]);
        if (diff.length > 0) {
          changes.modified.push({
            type: 'schema',
            name,
            changes: diff
          });
        }
      }
    });

    return changes;
  }

  /**
   * Create endpoint map
   */
  endpointMap(endpoints) {
    return endpoints.reduce((map, ep) => {
      const key = `${ep.method}:${ep.path}`;
      map[key] = ep;
      return map;
    }, {});
  }

  /**
   * Create schema map
   */
  schemaMap(schemas) {
    return schemas.reduce((map, schema) => {
      map[schema.name] = schema;
      return map;
    }, {});
  }

  /**
   * Compare endpoint fields
   */
  compareEndpointFields(oldEp, newEp) {
    const changes = [];
    
    const oldFields = new Set(oldEp.requestFields?.map(f => f.name) || []);
    const newFields = new Set(newEp.requestFields?.map(f => f.name) || []);

    newFields.forEach(f => {
      if (!oldFields.has(f)) {
        changes.push({ type: 'field_added', field: f });
      }
    });

    oldFields.forEach(f => {
      if (!newFields.has(f)) {
        changes.push({ type: 'field_removed', field: f, breaking: true });
      }
    });

    return changes;
  }

  /**
   * Compare schema fields
   */
  compareSchemaFields(oldSchema, newSchema) {
    const changes = [];
    const oldFields = new Map(oldSchema.fields.map(f => [f.name, f]));
    const newFields = new Map(newSchema.fields.map(f => [f.name, f]));

    newFields.forEach((field, name) => {
      if (!oldFields.has(name)) {
        changes.push({ type: 'field_added', field: name });
      } else {
        const oldField = oldFields.get(name);
        if (oldField.type !== field.type) {
          changes.push({ 
            type: 'type_changed', 
            field: name, 
            from: oldField.type, 
            to: field.type,
            breaking: true
          });
        }
        if (oldField.required !== field.required && field.required) {
          changes.push({ 
            type: 'required_added', 
            field: name, 
            breaking: true 
          });
        }
      }
    });

    oldFields.forEach((field, name) => {
      if (!newFields.has(name) && field.required) {
        changes.push({ type: 'field_removed', field: name, breaking: true });
      }
    });

    return changes;
  }

  /**
   * Check if changes include breaking changes
   */
  hasBreakingChanges(changes) {
    return changes.modified.some(m => 
      m.changes?.some(c => c.breaking)
    ) || changes.removed.length > 0;
  }

  /**
   * Generate drift report
   */
  generateReport(driftResult) {
    return {
      timestamp: new Date().toISOString(),
      summary: {
        total: driftResult.added.length + driftResult.removed.length + driftResult.modified.length,
        added: driftResult.added.length,
        removed: driftResult.removed.length,
        modified: driftResult.modified.length
      },
      changes: driftResult,
      severity: driftResult.breakage ? 'critical' : 'info'
    };
  }
}

export default new DriftDetector();
