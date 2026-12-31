import { timingSafeEqual } from 'node:crypto';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RAILWAY_ENDPOINT = 'https://backboard.railway.com/graphql/v2';

function authorized(req: Request) {
  const expected = process.env.NXGAI_HOSTING_KEY || '';
  const supplied = req.headers.get('x-nxgai-hosting-key') || '';
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function railway<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const token = process.env.RAILWAY_API_TOKEN;
  if (!token) throw new Error('ยังไม่ได้ตั้งค่า RAILWAY_API_TOKEN ใน Vercel');
  const response = await fetch(RAILWAY_ENDPOINT, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
    cache: 'no-store',
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.errors?.length) {
    const message = result.errors?.[0]?.message || `Railway API ตอบกลับ HTTP ${response.status}`;
    throw new Error(message);
  }
  return result.data as T;
}

function config() {
  const projectId = process.env.RAILWAY_PROJECT_ID || '706fd61c-123e-4e15-baa3-05d47dac91a7';
  const environmentId = process.env.RAILWAY_ENVIRONMENT_ID || '8001157f-41d6-4d1f-b238-fd07ac3ce3c4';
  if (!projectId || !environmentId) throw new Error('ไม่พบ Project หรือ Environment ID ของ Railway');
  return { projectId, environmentId };
}

export async function GET(req: Request) {
  if (!authorized(req)) return Response.json({ error: 'รหัสผู้ดูแลไม่ถูกต้อง' }, { status: 401 });
  try {
    const { projectId, environmentId } = config();
    const data = await railway<{
      project: {
        id: string; name: string;
        services: { edges: { node: { id: string; name: string } }[] };
        environments: { edges: { node: { id: string; name: string } }[] };
      } | null;
    }>(`query Project($id: String!) {
      project(id: $id) {
        id name
        services { edges { node { id name } } }
        environments { edges { node { id name } } }
      }
    }`, { id: projectId });
    if (!data.project) return Response.json({ error: 'ไม่พบโปรเจกต์ Railway ที่กำหนด' }, { status: 404 });
    const services = await Promise.all(data.project.services.edges.map(async ({ node }) => {
      try {
        const instance = await railway<{ serviceInstance: { latestDeployment: { id: string; status: string; createdAt: string } | null } | null }>(
          `query Instance($serviceId: String!, $environmentId: String!) {
            serviceInstance(serviceId: $serviceId, environmentId: $environmentId) {
              latestDeployment { id status createdAt }
            }
          }`, { serviceId: node.id, environmentId });
        return { ...node, deployment: instance.serviceInstance?.latestDeployment || null };
      } catch {
        return { ...node, deployment: null };
      }
    }));
    return Response.json({
      connected: true,
      project: { id: data.project.id, name: data.project.name },
      environmentId,
      environments: data.project.environments.edges.map(({ node }) => node),
      services,
    });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : 'เชื่อมต่อ Railway ไม่สำเร็จ' }, { status: 502 });
  }
}

export async function POST(req: Request) {
  if (!authorized(req)) return Response.json({ error: 'รหัสผู้ดูแลไม่ถูกต้อง' }, { status: 401 });
  try {
    const { projectId, environmentId } = config();
    const body = await req.json();
    const action = typeof body?.action === 'string' ? body.action : '';

    if (action === 'create') {
      const name = typeof body.name === 'string' ? body.name.trim().slice(0, 48) : '';
      const sourceType = body.sourceType === 'image' ? 'image' : 'repo';
      const sourceValue = typeof body.sourceValue === 'string' ? body.sourceValue.trim() : '';
      const branch = typeof body.branch === 'string' ? body.branch.trim().slice(0, 80) : 'main';
      if (!/^[a-zA-Z0-9][a-zA-Z0-9 _.-]{1,47}$/.test(name)) {
        return Response.json({ error: 'ชื่อบริการต้องมี 2–48 ตัวอักษร และใช้ตัวอักษรหรือตัวเลขเป็นตัวแรก' }, { status: 400 });
      }
      if (sourceType === 'repo' && !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(sourceValue)) {
        return Response.json({ error: 'กรอก GitHub Repository ในรูปแบบ owner/repository' }, { status: 400 });
      }
      if (sourceType === 'image' && !/^[a-zA-Z0-9][a-zA-Z0-9._/:@-]{1,180}$/.test(sourceValue)) {
        return Response.json({ error: 'ชื่อ Docker image ไม่ถูกต้อง' }, { status: 400 });
      }
      const input: Record<string, unknown> = {
        projectId, environmentId, name,
        source: sourceType === 'repo' ? { repo: sourceValue } : { image: sourceValue },
      };
      if (sourceType === 'repo') input.branch = branch || 'main';
      const created = await railway<{ serviceCreate: { id: string; name: string } }>(
        `mutation CreateService($input: ServiceCreateInput!) {
          serviceCreate(input: $input) { id name }
        }`, { input });
      return Response.json({ service: created.serviceCreate, status: 'deployment_requested' }, { status: 201 });
    }

    if (action === 'redeploy' || action === 'start') {
      const serviceId = typeof body.serviceId === 'string' ? body.serviceId : '';
      if (!serviceId) return Response.json({ error: 'ไม่พบ Service ID' }, { status: 400 });
      const owned = await railway<{ service: { id: string; projectId: string } | null }>(
        `query Service($id: String!) { service(id: $id) { id projectId } }`, { id: serviceId });
      if (!owned.service || owned.service.projectId !== projectId) {
        return Response.json({ error: 'ไม่พบบริการในโปรเจกต์นี้' }, { status: 404 });
      }
      const mutation = action === 'start'
        ? `mutation Start($serviceId: String!, $environmentId: String!) { serviceInstanceDeployV2(serviceId: $serviceId, environmentId: $environmentId) }`
        : `mutation Redeploy($serviceId: String!, $environmentId: String!) { serviceInstanceRedeploy(serviceId: $serviceId, environmentId: $environmentId) }`;
      const result = await railway<Record<string, string>>(mutation, { serviceId, environmentId });
      return Response.json({ ok: true, deploymentId: Object.values(result)[0] || null });
    }

    return Response.json({ error: 'ไม่รู้จักคำสั่งนี้' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : 'ดำเนินการกับ Hosting ไม่สำเร็จ' }, { status: 502 });
  }
}
