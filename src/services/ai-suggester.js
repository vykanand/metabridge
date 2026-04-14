/**
 * AI Suggestion Engine
 * Provides intelligent suggestions for mapping fixes and transformations
 */
export class AISuggester {
  /**
   * Suggest fixes for broken mappings based on drift
   */
  suggestFixes(driftResult, existingMappings) {
    const suggestions = [];

    driftResult.removed.forEach(change => {
      if (change.type === 'field_removed' || change.type === 'endpoint') {
        suggestions.push({
          type: 'removal',
          severity: 'high',
          message: `Field/endpoint ${change.field || change.id} no longer exists`,
          action: 'remove_mapping',
          target: change.field || change.id
        });
      }
    });

    driftResult.modified.forEach(change => {
      change.changes?.forEach(c => {
        if (c.breaking) {
          suggestions.push({
            type: 'modification',
            severity: 'high',
            message: `${c.type} on ${c.field}: ${c.from || ''} → ${c.to || ''}`,
            action: 'update_mapping',
            field: c.field,
            suggestion: this.getModificationSuggestion(c)
          });
        }
      });
    });

    driftResult.added.forEach(change => {
      if (change.type === 'field_added') {
        suggestions.push({
          type: 'addition',
          severity: 'low',
          message: `New field available: ${change.field}`,
          action: 'add_mapping',
          field: change.field
        });
      }
    });

    return suggestions;
  }

  /**
   * Get suggestion for modification type
   */
  getModificationSuggestion(change) {
    switch (change.type) {
      case 'type_changed':
        return `Add transform function to convert ${change.from} to ${change.to}`;
      case 'required_added':
        return `Ensure source provides this field or mark as optional in mapping`;
      case 'field_removed':
        return `Remove this field from mapping or find alternative`;
      default:
        return 'Review mapping configuration';
    }
  }

  /**
   * Suggest alternative field mappings
   */
  suggestAlternatives(brokenField, availableFields, semanticMapper) {
    const alternatives = availableFields
      .filter(f => f.name !== brokenField)
      .map(field => ({
        field: field.fullName,
        confidence: semanticMapper.nameSimilarity(brokenField, field.name),
        type: field.type
      }))
      .filter(a => a.confidence > 0.3)
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 5);

    return alternatives;
  }

  /**
   * Suggest transformation functions
   */
  suggestTransform(sourceType, targetType) {
    const transforms = {
      'string->number': ['parseInt', 'parseFloat', 'Number'],
      'number->string': ['String', 'toString'],
      'string->boolean': ['Boolean', 'check truthy'],
      'any->string': ['String', 'JSON.stringify'],
      'array->string': ['join', 'JSON.stringify'],
      'string->array': ['split', 'JSON.parse']
    };

    const key = `${sourceType}->${targetType}`;
    return transforms[key] || ['custom_transform'];
  }

  /**
   * Generate mapping confidence report
   */
  generateConfidenceReport(mappings) {
    const high = mappings.filter(m => m.confidence >= 0.8).length;
    const medium = mappings.filter(m => m.confidence >= 0.5 && m.confidence < 0.8).length;
    const low = mappings.filter(m => m.confidence < 0.5).length;

    return {
      total: mappings.length,
      high,
      medium,
      low,
      needsReview: low > 0,
      reviewFields: mappings.filter(m => m.confidence < 0.5).map(m => m.from)
    };
  }

  /**
   * Suggest canonical model improvements
   */
  suggestCanonicalImprovements(canonicalSchema) {
    const suggestions = [];

    // Check for type inconsistencies
    const typeGroups = {};
    canonicalSchema.mappings.forEach(m => {
      const key = m.from.split('.')[0];
      if (!typeGroups[key]) typeGroups[key] = [];
      typeGroups[key].push(m);
    });

    Object.values(typeGroups).forEach(group => {
      const types = new Set(group.map(m => m.sourceType));
      if (types.size > 1) {
        suggestions.push({
          type: 'type_inconsistency',
          message: `Multiple types in group: ${Array.from(types).join(', ')}`,
          fields: group.map(m => m.from)
        });
      }
    });

    return suggestions;
  }
}

export default new AISuggester();
