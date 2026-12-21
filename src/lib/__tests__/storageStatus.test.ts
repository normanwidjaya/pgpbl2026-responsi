import { describe, expect, it } from 'vitest';
import { getStoragePresentation } from '../storageStatus';

describe('getStoragePresentation', () => {
  it('says Firebase is not connected when running on local drafts', () => {
    const presentation = getStoragePresentation({
      mode: 'local',
      connected: false,
    });

    expect(presentation.tone).toBe('warning');
    expect(presentation.title).toBe('Belum terhubung ke Firebase');
    expect(presentation.compactLabel).toBe('Belum terhubung');
    expect(presentation.description).toContain('draf lokal');
  });

  it('says Firebase is connected once the realtime connection is live', () => {
    const presentation = getStoragePresentation({
      mode: 'firebase',
      connected: true,
      projectId: 'spatiora',
    });

    expect(presentation.tone).toBe('success');
    expect(presentation.title).toBe('Firebase tersambung');
    expect(presentation.compactLabel).toBe('Tersambung');
    expect(presentation.description).toBe(
      'Sinkron real-time ke proyek spatiora.',
    );
  });

  it('shows a neutral description when the project id is unavailable', () => {
    const presentation = getStoragePresentation({
      mode: 'firebase',
      connected: true,
    });

    expect(presentation.description).toBe(
      'Sinkron real-time ke Firebase Realtime Database.',
    );
  });

  it('does not claim a connection while Firebase is still connecting', () => {
    const presentation = getStoragePresentation({
      mode: 'firebase',
      connected: false,
    });

    expect(presentation.tone).toBe('warning');
    expect(presentation.title).toBe('Menghubungkan ke Firebase…');
    expect(presentation.compactLabel).toBe('Menghubungkan…');
  });

  it('reports a connection error distinctly from a live connection', () => {
    const presentation = getStoragePresentation({
      mode: 'firebase',
      connected: true,
      hasError: true,
    });

    expect(presentation.tone).toBe('danger');
    expect(presentation.title).toBe('Tidak terhubung ke Firebase');
    expect(presentation.compactLabel).toBe('Tidak terhubung');
  });
});
