
import { useEffect, useRef, useState } from 'react';
import { analyzeStill } from '../face/engine.js';
import { isFrontal, turnOk } from '../face/pose.js';

// Three straight-facing photos for initial face registration.
export const enrollSteps = [
  {
    id: 'front-1',
    title: 'First photo',
    instruction: 'Look straight into the camera.',
    direction: 'straight',
  },
  {
    id: 'front-2',
    title: 'Second photo',
    instruction: 'Keep your head straight and look at the camera.',
    direction: 'straight',
  },
  {
    id: 'front-3',
    title: 'Final photo',
    instruction: 'Remain facing the camera.',
    direction: 'straight',
  },
];

// Attendance requires one frontal photo and one head-turn photo.
export function punchSteps(direction) {
  return [
    {
      id: 'front',
      title: 'Look straight ahead',
      instruction: 'Face the camera directly.',
      direction: 'straight',
    },
    {
      id: 'turn',
      title: direction === 'turn_left' ? 'Turn your head left' : 'Turn your head right',
      instruction: direction === 'turn_left'
        ? 'Slowly turn your head to your left.'
        : 'Slowly turn your head to your right.',
      direction,
    },
  ];
}

export function CameraStage({
  steps = [],
  busyLabel = false,
  onReady,
  onReset,
  onCancel,
  action,
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [photos, setPhotos] = useState([]);
  const [complete, setComplete] = useState(false);

  const currentStep = steps[stepIndex];

  // Start the camera and release it when the component is removed.
  useEffect(() => {
    let cancelled = false;

    async function startCamera() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Your browser does not support camera access. Please use a modern browser.');
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: 'user',
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        if (!cancelled) {
          setCameraReady(true);
          setCameraError('');
        }
      } catch (e) {
        if (!cancelled) {
          setCameraError(
            e.name === 'NotAllowedError'
              ? 'Camera permission was denied. Allow camera access in your browser settings.'
              : e.name === 'NotFoundError'
                ? 'No camera was found on this device.'
                : e.message || 'Unable to start your camera.'
          );
        }
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  async function capture() {
    if (!videoRef.current || !cameraReady || checking || !currentStep) return;

    setError('');

    const video = videoRef.current;

    if (!video.videoWidth || !video.videoHeight) {
      setError('Camera is not ready. Please wait a moment and try again.');
      return;
    }

    setChecking(true);

    try {
      const canvas = document.createElement('canvas');

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      // Keep the original camera coordinates unmirrored for pose analysis.
      const context = canvas.getContext('2d');
      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      const result = await analyzeStill(canvas);

      if (!result.ok) {
        setError(result.reason);
        return;
      }

      const poseValid = currentStep.direction === 'straight'
        ? isFrontal(result.yaw)
        : turnOk(currentStep.direction, result.yaw);

      if (!poseValid) {
        setError(
          currentStep.direction === 'straight'
            ? 'Please face the camera directly and keep your head straight.'
            : currentStep.direction === 'turn_left'
              ? 'Please turn your head a little further to your left.'
              : 'Please turn your head a little further to your right.'
        );
        return;
      }

      const updatedPhotos = [
        ...photos,
        {
          descriptor: result.descriptor,
          yaw: result.yaw,
        },
      ];

      setPhotos(updatedPhotos);

      if (stepIndex + 1 < steps.length) {
        setStepIndex((index) => index + 1);
      } else {
        setComplete(true);
        onReady?.(updatedPhotos);
      }
    } catch (e) {
      setError(e.message || 'Unable to analyse the photo. Please try again.');
    } finally {
      setChecking(false);
    }
  }

  function resetCapture() {
    setPhotos([]);
    setStepIndex(0);
    setComplete(false);
    setError('');
    onReset?.();
  }

  if (!steps.length) {
    return <p className="muted">No camera instructions are available.</p>;
  }

  return (
    <div className="camera-stage">
      {!complete ? (
        <>
          <div className="capture-progress">
            <span className="muted small">
              Step {stepIndex + 1} of {steps.length}
            </span>

            <div className="capture-progress-track">
              <div
                className="capture-progress-fill"
                style={{
                  width: `${(photos.length / steps.length) * 100}%`,
                }}
              />
            </div>
          </div>

          <div className="camera-instruction">
            <h2>{currentStep.title}</h2>
            <p className="muted">{currentStep.instruction}</p>
          </div>

          <div className="camera-preview">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              style={{
                width: '100%',
                display: 'block',
                transform: 'scaleX(-1)',
                borderRadius: 12,
              }}
            />

            {!cameraReady && !cameraError && (
              <div className="camera-overlay">
                Starting camera...
              </div>
            )}
          </div>

          {cameraError && (
            <div className="alert alert-bad" role="alert">
              {cameraError}
            </div>
          )}

          {error && (
            <div className="alert alert-bad" role="alert">
              {error}
            </div>
          )}

          <div className="camera-actions">
            <button
              type="button"
              className="big"
              disabled={!cameraReady || checking || !!cameraError}
              onClick={capture}
            >
              {checking
                ? 'Checking your face...'
                : cameraReady
                  ? 'Capture photo'
                  : 'Waiting for camera...'}
            </button>

            {onCancel && (
              <button
                type="button"
                className="btn"
                disabled={checking}
                onClick={onCancel}
              >
                Cancel
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="capture-review stack">
          <div className="badge ok">Capture complete</div>

          <h2>All photos captured successfully</h2>

          <p className="muted">
            {photos.length} photo(s) passed facial recognition and positioning checks.
            You can now continue.
          </p>

          <button
            type="button"
            className="btn"
            disabled={busyLabel || checking}
            onClick={resetCapture}
          >
            Retake photos
          </button>

          {action}
        </div>
      )}
    </div>
  );
}
