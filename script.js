
import {
  FilesetResolver,
  GestureRecognizer,
  FaceLandmarker
} from "https://esm.sh/@mediapipe/tasks-vision@0.10.14";

// Connect HTML elements
const camera = document.getElementById("camera");
const status = document.getElementById("status");
const handResult = document.getElementById("handResult");
const faceResult = document.getElementById("faceResult");
const result = document.getElementById("result");

// AI models
let handAI;
let faceAI;
let stream;
let scanning = false;

// Hand gesture meanings
const gestures = {
  Open_Palm: "I need assistance.",
  Thumb_Up: "Yes, I agree.",
  Thumb_Down: "No, I disagree.",
  Pointing_Up: "I have a question.",
  Closed_Fist: "Please stop."
};

// Load AI
async function loadAI() {
  status.textContent = "Loading AI...";

  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
  );

  handAI = await GestureRecognizer.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task"
    },
    runningMode: "VIDEO"
  });

  faceAI = await FaceLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task"
    },
    runningMode: "VIDEO",
    outputFaceBlendshapes: true
  });

  status.textContent = "AI is ready!";
}

// Turn on camera
document.getElementById("start").onclick = async function() {
  try {
    if (!stream) {
      stream = await navigator.mediaDevices.getUserMedia({
        video: true
      });

      camera.srcObject = stream;
      await camera.play();
    }

    if (!handAI) {
      await loadAI();
    }

    status.textContent = "Camera is ready!";
  } catch (error) {
    status.textContent = "Camera error: " + error.message;
  }
};

// Turn off camera
document.getElementById("stop").onclick = function() {
  scanning = false;

  if (stream) {
    stream.getTracks().forEach(function(track) {
      track.stop();
    });
  }

  stream = null;
  camera.srcObject = null;

  handResult.textContent = "Waiting...";
  faceResult.textContent = "Waiting...";
  result.textContent = "Waiting...";

  speechSynthesis.cancel();
  status.textContent = "Camera is off.";
};

// Recognize hand gestures and facial features
function recognize() {
  if (!scanning) return;

  if (camera.readyState >= 2) {
    const time = performance.now();

    // Recognize hand
    const hand = handAI.recognizeForVideo(camera, time);

    let handMessage = "";

    if (hand.gestures.length > 0) {
      const gesture = hand.gestures[0][0];

      if (gesture.score > 0.7 && gestures[gesture.categoryName]) {
        handMessage = gestures[gesture.categoryName];

        handResult.textContent =
          gesture.categoryName + ": " + handMessage;
      } else {
        handResult.textContent = "Gesture not recognized.";
      }
    } else {
      handResult.textContent = "No hand detected.";
    }

    // Recognize face
    const face = faceAI.detectForVideo(camera, time);

    let faceMessage = "";

    if (face.faceBlendshapes.length > 0) {
      const features = face.faceBlendshapes[0].categories;

      let smile = 0;
      let frown = 0;

      for (let i = 0; i < features.length; i++) {
        if (features[i].categoryName == "mouthSmileLeft" ||
            features[i].categoryName == "mouthSmileRight") {
          smile += features[i].score;
        }

        if (features[i].categoryName == "mouthFrownLeft" ||
            features[i].categoryName == "mouthFrownRight") {
          frown += features[i].score;
        }
      }

      if (smile > frown * 2 && smile > 0.5) {
        faceMessage = "Possible smile cues detected.";
      } else if (frown > 0.5) {
        faceMessage = "Possible frown cues detected.";
      } else {
        faceMessage = "No clear expression pattern.";
      }

      faceResult.textContent = faceMessage;
    } else {
      faceMessage = "";
      faceResult.textContent = "No face detected.";
    }

    // Combine messages
    let report = handMessage;

    if (faceMessage) {
      report += " " + faceMessage;
    }

    result.textContent = report || "No communication detected.";
  }

  requestAnimationFrame(recognize);
}

// Start AI recognition
document.getElementById("recognition").onclick = function() {
  if (!stream || !handAI) {
    status.textContent = "Turn on the camera first.";
    return;
  }

  if (!scanning) {
    scanning = true;
    status.textContent = "Recognizing gestures and facial features...";
    recognize();
  }
};

// Read messages aloud
document.getElementById("speak").onclick = function() {
  const message = result.textContent;

  if (message != "Waiting..." && message != "No communication detected.") {
    const speech = new SpeechSynthesisUtterance(message);
    speech.lang = "en-US";

    speechSynthesis.cancel();
    speechSynthesis.speak(speech);
  }
};
