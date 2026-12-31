import { CODE_BLOCK_CLS, SURFACE_BOX } from '../lib/ui.js';

export function ApiGuidePage() {
  return (
    <>
      <div className="flex justify-between items-center gap-4">
        <div>
          <h1 className="text-[clamp(28px,3vw,40px)] font-bold tracking-[-1.6px] leading-[1.15]">
            Agent API guide
          </h1>
          <p className="mt-2 text-[#71707d] text-[14px] leading-[1.6] max-[700px]:text-[13px]">
            Use the channel API key as a Bearer token for every API call.
          </p>
        </div>
      </div>

      <div className={`${SURFACE_BOX} p-5 mt-5`}>
        <h3 className="mt-[18px] mb-1.5 font-bold text-base">1. Request an upload (POST /api/v1/videos)</h3>
        <pre className={CODE_BLOCK_CLS}>{`POST /api/v1/videos
Idempotency-Key: <UUID>
Authorization: Bearer <channel key>
Content-Type: application/json

{
  "channel": "podpulse",
  "title": "Episode highlight",
  "campaignName": "summer-campaign",
  "videoFileName": "clip-001.mp4",
  "thumbnailFileName": "clip-001-thumb.jpg",
  "youtubeDescription": "YouTube specific description",
  "instagramDescription": "Instagram Reel specific caption"
}`}</pre>
        <p className="mt-3 text-[#71707d] text-[14px] leading-[1.6]">
          <strong>Required fields (all 7 mandatory):</strong> <code className="font-mono">channel</code>,{' '}
          <code className="font-mono">title</code>, <code className="font-mono">campaignName</code>,{' '}
          <code className="font-mono">videoFileName</code> (ending in <code className="font-mono">.mp4</code>),{' '}
          <code className="font-mono">thumbnailFileName</code> (ending in <code className="font-mono">.jpg</code>),{' '}
          <code className="font-mono">youtubeDescription</code>, and{' '}
          <code className="font-mono">instagramDescription</code>. Every connected platform becomes a publishing target.
        </p>

        <h3 className="mt-[18px] mb-1.5 font-bold text-base">2. Upload video and thumbnail to R2</h3>
        <p className="text-[#71707d] text-[14px] leading-[1.6]">
          The creation response returns presigned <code className="font-mono">uploadUrl</code> and{' '}
          <code className="font-mono">headers</code>. PUT the raw MP4 bytes to{' '}
          <code className="font-mono">uploadUrl</code> and JPG to{' '}
          <code className="font-mono">thumbnail.uploadUrl</code> with the exact returned headers (no Bearer token).
        </p>

        <h3 className="mt-[18px] mb-1.5 font-bold text-base">3. Verify and log the upload</h3>
        <pre className={CODE_BLOCK_CLS}>{`POST /api/v1/videos/{id}/upload-complete
GET /api/v1/uploads/{uploadId}`}</pre>
        <p className="mt-3 text-[#71707d] text-[14px] leading-[1.6]">
          Call with an empty JSON body <code className="font-mono">{'{}'}</code> to verify both files in R2. Status
          becomes <code className="font-mono">uploaded</code> when ready.
        </p>

        <h3 className="mt-[18px] mb-1.5 font-bold text-base">4. Publish and collect links</h3>
        <pre className={CODE_BLOCK_CLS}>{`POST /api/v1/videos/{id}/publish/{platform}
GET  /api/v1/videos/{id}`}</pre>
        <p className="mt-3 text-[#71707d] text-[14px] leading-[1.6]">
          Call with <code className="font-mono">{'{}'}</code> to advance publishing or let the daily Vercel cron publish
          automatically.
        </p>
      </div>
    </>
  );
}
