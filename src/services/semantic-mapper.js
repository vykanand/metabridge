/**
 * Semantic Mapping Engine
 * Performs semantic field matching between two APIs using similarity scoring
 */
export class SemanticMapper {
  /**
   * Generate mappings between two normalized schemas
   */
  generateMappings(sourceSchema, targetSchema) {
    const mappings = [];
    const sourceFields = this.getAllFields(sourceSchema);
    const targetFields = this.getAllFields(targetSchema);

    sourceFields.forEach(sourceField => {
      const bestMatch = this.findBestMatch(sourceField, targetFields);
      if (bestMatch && bestMatch.confidence > 0.5) {
        mappings.push({
          from: sourceField.fullName,
          to: bestMatch.fullName,
          confidence: bestMatch.confidence,
          transformFunction: this.suggestTransform(sourceField, bestMatch),
          sourceType: sourceField.type,
          targetType: bestMatch.type
        });
      }
    });

    return mappings.sort((a, b) => b.confidence - a.confidence);
  }

  /**
   * Extract all fields from schema
   */
  getAllFields(schema) {
    const fields = [];
    schema.schemas.forEach(s => {
      s.fields.forEach(f => {
        fields.push({
          fullName: `${s.name}.${f.name}`,
          name: f.name,
          type: f.type,
          description: f.description,
          context: s.name
        });
      });
    });
    schema.endpoints.forEach(ep => {
      (ep.requestFields || []).forEach(f => {
        fields.push({
          fullName: `${ep.method}${ep.path}.${f.name}`,
          name: f.name,
          type: f.type,
          description: f.description,
          context: `${ep.method}${ep.path}`
        });
      });
    });
    return fields;
  }

  /**
   * Find best matching field using similarity scoring
   */
  findBestMatch(sourceField, targetFields) {
    let bestMatch = null;
    let maxScore = 0;

    targetFields.forEach(target => {
      const score = this.calculateSimilarity(sourceField, target);
      if (score > maxScore) {
        maxScore = score;
        bestMatch = { ...target, confidence: score };
      }
    });

    return bestMatch;
  }

  /**
   * Calculate similarity score between two fields
   */
  calculateSimilarity(fieldA, fieldB) {
    const nameScore = this.nameSimilarity(fieldA.name, fieldB.name);
    const typeScore = this.typeCompatibility(fieldA.type, fieldB.type);
    const descScore = this.descriptionSimilarity(fieldA.description, fieldB.description);

    // Weighted scoring
    return (nameScore * 0.5) + (typeScore * 0.3) + (descScore * 0.2);
  }

  /**
   * Name similarity using string matching
   */
  nameSimilarity(nameA, nameB) {
    const a = nameA.toLowerCase().replace(/[_-]/g, '');
    const b = nameB.toLowerCase().replace(/[_-]/g, '');

    if (a === b) return 1.0;
    if (a.includes(b) || b.includes(a)) return 0.8;

    // Levenshtein-like distance
    const distance = this.levenshteinDistance(a, b);
    const maxLen = Math.max(a.length, b.length);
    return 1 - (distance / maxLen);
  }

  /**
   * Simple Levenshtein distance
   */
  levenshteinDistance(a, b) {
    const matrix = [];
    for (let i = 0; i <= b.length; i++) {
      matrix[i] = [i];
    }
    for (let j = 0; j <= a.length; j++) {
      matrix[0][j] = j;
    }
    for (let i = 1; i <= b.length; i++) {
      for (let j = 1; j <= a.length; j++) {
        const cost = a[j - 1] === b[i - 1] ? 0 : 1;
        matrix[i][j] = Math.min(
          matrix[i - 1][j] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j - 1] + cost
        );
      }
    }
    return matrix[b.length][a.length];
  }

  /**
   * Type compatibility check
   */
  typeCompatibility(typeA, typeB) {
    if (typeA === typeB) return 1.0;
    if (typeA === 'any' || typeB === 'any') return 0.7;
    if ((typeA === 'number' && typeB === 'string') || 
        (typeA === 'string' && typeB === 'number')) return 0.5;
    return 0.2;
  }

  /**
   * Description similarity
   */
  descriptionSimilarity(descA, descB) {
    if (!descA || !descB) return 0.3;
    const wordsA = new Set(descA.toLowerCase().split(/\s+/));
    const wordsB = new Set(descB.toLowerCase().split(/\s+/));
    const intersection = [...wordsA].filter(x => wordsB.has(x));
    const union = new Set([...wordsA, ...wordsB]);
    return intersection.length / union.size;
  }

  /**
   * Suggest transformation function if needed
   */
  suggestTransform(source, target) {
    if (source.type === target.type) return null;
    if (source.type === 'string' && target.type === 'number') return 'parseInt';
    if (source.type === 'number' && target.type === 'string') return 'String';
    return 'transform';
  }
}

export default new SemanticMapper();
