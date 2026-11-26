import type { MediaAttachment } from '../types/schema';
import { supabase } from './supabase';

export interface AttachmentUploadOptions {
  category?: 'tasks' | 'notes';
  customUrl?: string;
}

/**
 * Validates image file type and size.
 * Enforces images only and max 15MB.
 */
export function validateImageFile(file: File, maxSizeBytes: number = 15 * 1024 * 1024): { valid: boolean; error?: string } {
  if (!file.type.startsWith('image/')) {
    return { valid: false, error: 'Only image files (JPEG, PNG, WebP, GIF, SVG) are allowed.' };
  }
  if (file.size > maxSizeBytes) {
    const sizeMb = Math.round(maxSizeBytes / (1024 * 1024));
    return { valid: false, error: `File is too large. Maximum size is ${sizeMb}MB.` };
  }
  return { valid: true };
}

/**
 * Converts a raw File to base64 Data URL for local/offline fallback display.
 */
export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

/**
 * Upload an image to Cloudflare R2 through a short-lived link from the r2-presign function.
 * The storage key stays on the server. Falls back to a data URL if the upload fails.
 */
export async function uploadAttachment(
  file: File,
  category: 'tasks' | 'notes' = 'tasks'
): Promise<MediaAttachment> {
  const validation = validateImageFile(file);
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid file');
  }

  const fileId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2);

  try {
    // 1. Signed PUT to Cloudflare R2
    const { data, error } = await supabase.functions.invoke<{ uploadUrl: string; publicUrl: string }>('r2-presign', {
      body: { category, contentType: file.type, size: file.size, extension: file.name.split('.').pop() },
    });
    if (error || !data) throw error ?? new Error('No upload link');
    const uploadRes = await fetch(data.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': file.type },
      body: file,
    });

    if (uploadRes.ok) {
      return {
        id: fileId,
        url: data.publicUrl,
        name: file.name,
        size: file.size,
        type: file.type,
        created_at: new Date().toISOString(),
      };
    } else {
      console.warn('R2 upload status not OK:', uploadRes.status);
    }
  } catch (err) {
    console.warn('R2 upload failed, falling back to local storage:', err);
  }

  // 2. Direct client fallback: generate responsive data URL for offline access
  const dataUrl = await fileToDataUrl(file);
  return {
    id: fileId,
    url: dataUrl,
    name: file.name,
    size: file.size,
    type: file.type,
    created_at: new Date().toISOString(),
  };
}
