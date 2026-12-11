import { describe, expect, it } from 'vitest';
import { buildContext, handleSignUpload, passwordMatches, signParams } from '../api/_lib';

const env = {
  CLOUDINARY_CLOUD_NAME: 'demo',
  CLOUDINARY_API_KEY: 'key',
  CLOUDINARY_API_SECRET: 'abcd',
  ADMIN_PASSWORD: 'hunter2',
};

describe('signParams', () => {
  it('matches the example in Cloudinary’s docs', () => {
    expect(
      signParams({ eager: 'w_400,h_300,c_pad|w_260,h_200,c_crop', public_id: 'sample_image', timestamp: 1315060510 }, 'abcd'),
    ).toBe('bfd09f95f331f558cbd1320e67aa8d488770583e');
  });
});

describe('admin auth', () => {
  it('checks the password', () => {
    expect(passwordMatches('hunter2', 'hunter2')).toBe(true);
    expect(passwordMatches('nope', 'hunter2')).toBe(false);
    expect(passwordMatches('', undefined)).toBe(false);
  });

  it('refuses to sign without the right password', () => {
    expect(handleSignUpload({ password: 'x', name: 'Tree', category: 'nature' }, env).status).toBe(401);
  });

  it('signs an upload with folder, tag and context', () => {
    const r = handleSignUpload({ password: 'hunter2', name: 'Oak | tree', category: 'nature', w: 2, h: 2 }, env);
    expect(r.status).toBe(200);
    const j = r.json as Record<string, string | number>;
    expect(j.folder).toBe('dnd-map-assets');
    expect(j.tags).toBe('dnd-asset');
    expect(j.context).toBe(buildContext({ name: 'Oak | tree', category: 'nature', w: 2, h: 2 }));
    expect(j.context).toContain('name=Oak \\| tree');
    const { context, folder, tags, timestamp } = j;
    expect(j.signature).toBe(signParams({ context, folder, tags, timestamp }, 'abcd'));
  });

  it('reports missing server config', () => {
    expect(handleSignUpload({ password: 'x' }, {}).status).toBe(500);
  });
});
