import type { APIRoute, GetStaticPaths } from 'astro';
import deals from '../../../data/deals.json?raw';
import sources from '../../../data/sources.json?raw';
import dealCsv from '../../../data/deals.csv?raw';
import sourceCsv from '../../../data/sources.csv?raw';
import dealSchema from '../../../data/schemas/deal.schema.json?raw';
import sourceSchema from '../../../data/schemas/source.schema.json?raw';

const generated = import.meta.glob<string>('/data/{categories,archives,collection}/**/*.json', {
  query: '?raw', import: 'default', eager: true,
});
const files = {
  'deals.json': deals, 'sources.json': sources, 'deals.csv': dealCsv, 'sources.csv': sourceCsv,
  'deal.schema.json': dealSchema, 'source.schema.json': sourceSchema,
  ...Object.fromEntries(Object.entries(generated).map(([path, content]) => [path.replace('/data/', ''), content])),
};
export const getStaticPaths = (() => Object.entries(files).map(([file, content]) => ({
  params: { file }, props: { content },
}))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params, props }) => new Response(props.content, {
  headers: { 'Content-Type': params.file?.endsWith('.csv') ? 'text/csv; charset=utf-8' : 'application/json; charset=utf-8' },
});
