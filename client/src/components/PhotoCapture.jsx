import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { analyzeStill } from '../face/engine.js';
import { isFrontal, turnOk } from '../face/pose.js';

/* --------------------------------------------------
 * Enrollment Steps
 * -------------------------------------------------- */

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

/* --------------------------------------------------
 * Attendance Steps
 * -------------------------------------------------- */

export const punchSteps = (direction) => {
  const turningLeft = direction === 'turn_left';

  return [
    {
      id: 'front',
      title: 'Look straight ahead',
      instruction: 'Face the camera directly.',
      direction: 'straight',
    },
    {
      id: 'turn',
      title: turningLeft
        ? 'Turn your head left'
        : 'Turn your head right',
      instruction: turningLeft
        ? 'Slowly turn your head to your left.'
        : 'Slowly turn your head to your right.',
      direction,
    },
  ];
};

/* --------------------------------------------------
 * Camera Stage
 * -------------------------------------------------- */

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

  const currentStep = useMemo(
    () => steps[stepIndex],
    [steps, stepIndex]
  );

  const progress = useMemo(
    () => (photos.length / steps.length) * 100,
    [photos.length, steps.length]
  );

  /* --------------------------------------------------
   * Helpers
   * -------------------------------------------------- */

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  const createSnapshot = useCallback((video) => {
    const canvas = document.createElement('canvas');

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext('2d');

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    return canvas;
  }, []);

  const getPoseError = useCallback((direction) => {
    switch (direction) {
      case 'straight':
        return 'Please face the camera directly and keep your head straight.';

      case 'turn_left':
        return 'Please turn your head a little further to your left.';

      default:
        return 'Please turn your head a little further to your right.';
    }
  }, []);

  /* --------------------------------------------------
   * Camera Initialization
   * -------------------------------------------------- */

  useEffect(() => {
    let cancelled = false;

    async function startCamera() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error(
            'Your browser does not support camera access. Please use a modern browser.'
          );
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

        setCameraReady(true);
        setCameraError('');
      } catch (err) {
        if (cancelled) return;

        const message =
          err.name === 'NotAllowedError'
            ? 'Camera permission was denied. Allow camera access in your browser settings.'
            : err.name === 'NotFoundError'
            ? 'No camera was found on this device.'
            : err.message || 'Unable to start your camera.';

        setCameraError(message);
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [stopCamera]);

  /* --------------------------------------------------
   * Capture Photo
   * -------------------------------------------------- */

  const capture = useCallback(async () => {
    if (
      !videoRef.current ||
      !cameraReady ||
      checking ||
      !currentStep
    ) {
      return;
    }

    const video = videoRef.current;

    setError('');

    if (!video.videoWidth || !video.videoHeight) {
      setError(
        'Camera is not ready. Please wait a moment and try again.'
      );
      return;
    }

    setChecking(true);

    try {
      const canvas = createSnapshot(video);

      const result = await analyzeStill(canvas);

      if (!result.ok) {
        setError(result.reason);
        return;
      }

      const poseValid =
        currentStep.direction === 'straight'
          ? isFrontal(result.yaw)
          : turnOk(currentStep.direction, result.yaw);

      if (!poseValid) {
        setError(getPoseError(currentStep.direction));
        return;
      }

      const nextPhotos = [
        ...photos,
        {
          descriptor: result.descriptor,
          yaw: result.yaw,
        },
      ];

      setPhotos(nextPhotos);

      const lastStep = stepIndex >= steps.length - 1;

      if (lastStep) {
        setComplete(true);
        onReady?.(nextPhotos);
      } else {
        setStepIndex((prev) => prev + 1);
      }
    } catch (err) {
      setError(
        err.message ||
          'Unable to analyse the photo. Please try again.'
      );
    } finally {
      setChecking(false);
    }
  }, [
    cameraReady,
    checking,
    currentStep,
    photos,
    stepIndex,
    steps.length,
    createSnapshot,
    getPoseError,
    onReady,
  ]);

  /* --------------------------------------------------
   * Reset
   * -------------------------------------------------- */

  const resetCapture = useCallback(() => {
    setPhotos([]);
    setStepIndex(0);
    setComplete(false);
    setError('');

    onReset?.();
  }, [onReset]);

  if (!steps.length) {
    return (
      <p className="muted">
        No camera instructions are available.
      </p>
    );
  }

  /* --------------------------------------------------
   * Completed View
   * -------------------------------------------------- */

  if (complete) {
    return (
      <div className="camera-stage">
        <div className="capture-review stack">
          <div className="badge ok">
            Capture complete
          </div>

          <h2>All photos captured successfully</h2>

          <p className="muted">
            {photos.length} photo(s) passed facial recognition
            and positioning checks.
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
      </div>
    );
  }

  /* --------------------------------------------------
   * Capture View
   * -------------------------------------------------- */

  return (
    <div className="camera-stage">
      <div className="capture-progress">
        <span className="muted small">
          Step {stepIndex + 1} of {steps.length}
        </span>

        <div className="capture-progress-track">
          <div
            className="capture-progress-fill"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="camera-instruction">
        <h2>{currentStep.title}</h2>
        <p className="muted">
          {currentStep.instruction}
        </p>
      </div>

      <div className="camera-preview">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="camera-video"
          style={{
            width: '100%',
            display: 'block',
            borderRadius: 12,
            transform: 'scaleX(-1)',
          }}
        />

        {!cameraReady && !cameraError && (
          <div className="camera-overlay">
            Starting camera...
          </div>
        )}
      </div>

      {(cameraError || error) && (
        <div className="alert alert-bad" role="alert">
          {cameraError || error}
        </div>
      )}

      <div className="camera-actions">
        <button
          type="button"
          className="big"
          disabled={
            !cameraReady || checking || !!cameraError
          }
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
    </div>
  );
}