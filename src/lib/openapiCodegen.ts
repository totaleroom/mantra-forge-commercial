/**
 * Deterministic OpenAPI 3.1.0 YAML generator from Project IR.
 */
import { pluralizeKebab, type ProjectIR, type ProjectIRField } from './projectIR.js';

function yamlSafe(str: unknown): string {
  return JSON.stringify(String(str ?? ''));
}

function mapFieldToOpenApi(field: ProjectIRField): {
  type: string;
  format?: string;
  additionalProperties?: boolean;
  items?: { type: string; format?: string };
} {
  const t = String(field.prismaType || 'String');
  if (field.isVector) {
    return { type: 'array', items: { type: 'number', format: 'float' } };
  }
  if (t === 'Int') return { type: 'integer' };
  if (t === 'Float') return { type: 'number', format: 'float' };
  if (t === 'Boolean') return { type: 'boolean' };
  if (t === 'DateTime') return { type: 'string', format: 'date-time' };
  if (t === 'Json') return { type: 'object', additionalProperties: true };
  return { type: 'string' };
}

function renderSchemaProperties(fields: ProjectIRField[], indent = '        '): string[] {
  const lines: string[] = [];
  for (const field of fields) {
    const spec = mapFieldToOpenApi(field);
    lines.push(`${indent}${field.name}:`);
    lines.push(`${indent}  type: ${spec.type}`);
    if (spec.format) lines.push(`${indent}  format: ${spec.format}`);
    if (spec.additionalProperties) lines.push(`${indent}  additionalProperties: true`);
    if (spec.items) {
      lines.push(`${indent}  items:`);
      lines.push(`${indent}    type: ${spec.items.type}`);
      if (spec.items.format) lines.push(`${indent}    format: ${spec.items.format}`);
    }
    if (field.description) {
      lines.push(`${indent}  description: ${yamlSafe(field.description)}`);
    }
  }
  return lines;
}

export function emitOpenApiSpec(ir: Partial<ProjectIR> | null | undefined): string {
  const projectName = ir?.projectName || 'Project';
  const entities = ir?.entities || [];
  const tenancy = ir?.tenancy || 'user';
  const tenancyParamRef =
    tenancy === 'workspace' ? '        - $ref: "#/components/parameters/WorkspaceHeader"\n' : '';

  const lines: string[] = [
    'openapi: "3.1.0"',
    'info:',
    `  title: ${yamlSafe(`${projectName} API`)}`,
    '  version: "1.0.0"',
    `  description: ${yamlSafe(`Deterministic OpenAPI 3.1 contract generated from Project IR (${ir?.provider || 'sqlite'}, tenancy=${tenancy}).`)}`,
    'servers:',
    '  - url: /api',
    '    description: Primary API base',
    'security:',
    '  - bearerAuth: []',
    'paths:',
    '  /health:',
    '    get:',
    '      operationId: getHealth',
    '      summary: Service health check',
    '      security: []',
    '      responses:',
    '        "200":',
    '          description: Service healthy',
  ];

  for (const entity of entities) {
    const slug = pluralizeKebab(entity.modelName);
    const model = entity.modelName;
    const createSchema = `Create${model}Input`;

    lines.push(
      `  /${slug}:`,
      '    get:',
      `      operationId: list${model}`,
      `      summary: List ${model} records`,
      '      tags:',
      `        - ${model}`,
      ...(tenancyParamRef ? ['      parameters:', tenancyParamRef.trimEnd()] : []),
      '      responses:',
      '        "200":',
      `          description: Paginated ${model} list`,
      '          content:',
      '            application/json:',
      '              schema:',
      '                type: object',
      '                properties:',
      '                  data:',
      '                    type: array',
      '                    items:',
      `                      $ref: "#/components/schemas/${model}"`,
      '        "401":',
      '          $ref: "#/components/responses/UnauthorizedError"',
      '    post:',
      `      operationId: create${model}`,
      `      summary: Create ${model}`,
      '      tags:',
      `        - ${model}`,
      ...(tenancyParamRef ? ['      parameters:', tenancyParamRef.trimEnd()] : []),
      '      requestBody:',
      '        required: true',
      '        content:',
      '          application/json:',
      '            schema:',
      `              $ref: "#/components/schemas/${createSchema}"`,
      '      responses:',
      '        "201":',
      `          description: Created ${model}`,
      '          content:',
      '            application/json:',
      '              schema:',
      `                $ref: "#/components/schemas/${model}"`,
      '        "400":',
      '          $ref: "#/components/responses/ValidationError"',
      '        "401":',
      '          $ref: "#/components/responses/UnauthorizedError"',
      `  /${slug}/{id}:`,
      '    parameters:',
      '      - name: id',
      '        in: path',
      '        required: true',
      '        schema:',
      '          type: string',
      ...(tenancy === 'workspace'
        ? ['      - $ref: "#/components/parameters/WorkspaceHeader"']
        : []),
      '    get:',
      `      operationId: get${model}`,
      `      summary: Get ${model} by ID`,
      '      tags:',
      `        - ${model}`,
      '      responses:',
      '        "200":',
      `          description: ${model} record`,
      '          content:',
      '            application/json:',
      '              schema:',
      `                $ref: "#/components/schemas/${model}"`,
      '        "404":',
      '          $ref: "#/components/responses/NotFoundError"',
      '    patch:',
      `      operationId: update${model}`,
      `      summary: Update ${model}`,
      '      tags:',
      `        - ${model}`,
      '      requestBody:',
      '        required: true',
      '        content:',
      '          application/json:',
      '            schema:',
      `              $ref: "#/components/schemas/${createSchema}"`,
      '      responses:',
      '        "200":',
      `          description: Updated ${model}`,
      '          content:',
      '            application/json:',
      '              schema:',
      `                $ref: "#/components/schemas/${model}"`,
      '        "404":',
      '          $ref: "#/components/responses/NotFoundError"',
      '    delete:',
      `      operationId: delete${model}`,
      `      summary: Delete ${model}`,
      '      tags:',
      `        - ${model}`,
      '      responses:',
      '        "200":',
      `          description: Deleted ${model}`,
      '        "404":',
      '          $ref: "#/components/responses/NotFoundError"'
    );
  }

  lines.push(
    'components:',
    '  securitySchemes:',
    '    bearerAuth:',
    '      type: http',
    '      scheme: bearer',
    '      bearerFormat: JWT'
  );

  if (tenancy === 'workspace') {
    lines.push(
      '  parameters:',
      '    WorkspaceHeader:',
      '      name: x-workspace-id',
      '      in: header',
      '      required: true',
      '      schema:',
      '        type: string',
      '      description: Active workspace isolation ID'
    );
  }

  lines.push(
    '  responses:',
    '    UnauthorizedError:',
    '      description: Missing or invalid authentication token',
    '      content:',
    '        application/json:',
    '          schema:',
    '            $ref: "#/components/schemas/ApiError"',
    '    ValidationError:',
    '      description: Request payload failed Zod schema validation',
    '      content:',
    '        application/json:',
    '          schema:',
    '            $ref: "#/components/schemas/ApiError"',
    '    NotFoundError:',
    '      description: Resource not found inside active tenant scope',
    '      content:',
    '        application/json:',
    '          schema:',
    '            $ref: "#/components/schemas/ApiError"',
    '  schemas:',
    '    ApiError:',
    '      type: object',
    '      required:',
    '        - error',
    '      properties:',
    '        error:',
    '          type: string',
    '        code:',
    '          type: string'
  );

  for (const entity of entities) {
    const model = entity.modelName;
    const allFields = entity.fields || [];
    const inputFields = allFields.filter(
      (f) => !['createdAt', 'updatedAt', 'workspaceId', 'userId'].includes(f.name)
    );
    const requiredInput = inputFields.filter((f) => !f.optional).map((f) => f.name);

    lines.push(
      `    ${model}:`,
      '      type: object',
      '      required:',
      '        - id',
      '      properties:',
      '        id:',
      '          type: string',
      ...renderSchemaProperties(allFields),
      `    Create${model}Input:`,
      '      type: object',
      ...(requiredInput.length > 0
        ? ['      required:', ...requiredInput.map((name) => `        - ${name}`)]
        : []),
      '      properties:',
      ...(inputFields.length > 0
        ? renderSchemaProperties(inputFields)
        : ['        name:', '          type: string'])
    );
  }

  return `${lines.join('\n')}\n`;
}
