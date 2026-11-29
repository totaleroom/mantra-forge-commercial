/**
 * Parses Penpot W3C Design Tokens JSON output and maps
 * extracted variables to Tailwind CSS Theme Configuration structures.
 */
export function parsePenpotTokens(tokensJson) {
  const tailwindTheme = {
    colors: {},
    spacing: {},
    borderRadius: {},
    fontFamily: {}
  };
  
  if (!tokensJson) return tailwindTheme;

  try {
    const rawTokens = typeof tokensJson === 'string' ? JSON.parse(tokensJson) : tokensJson;
    
    // Recursively extract W3C format values
    const processNode = (node, path = []) => {
      if (node && typeof node === 'object') {
        if (node.$type && node.$value) {
          const key = path.join('-');
          const value = node.$value;
          
          if (node.$type === 'color') {
            tailwindTheme.colors[key] = value;
          } else if (node.$type === 'dimension') {
            if (key.includes('spacing') || key.includes('margin') || key.includes('padding') || key.includes('gap')) {
              tailwindTheme.spacing[key] = value;
            } else if (key.includes('radius')) {
              tailwindTheme.borderRadius[key] = value;
            }
          } else if (node.$type === 'fontFamily') {
            tailwindTheme.fontFamily[key] = value;
          }
        } else {
          Object.entries(node).forEach(([k, v]) => {
            if (!k.startsWith('$')) {
              processNode(v, [...path, k]);
            }
          });
        }
      }
    };
    
    processNode(rawTokens);
  } catch (err) {
    console.error('[PenpotParser] Failed to parse design tokens:', err);
  }
  
  return tailwindTheme;
}
