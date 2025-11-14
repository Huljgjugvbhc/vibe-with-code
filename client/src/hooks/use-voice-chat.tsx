import { useEffect, useRef, useState, useCallback } from "react";

interface UseVoiceChatProps {
  chatRoomId: string;
  userId: string;
  username: string;
  sendMessage: (message: any) => void;
  onIncomingCall?: (fromUserId: string, fromUsername: string) => void;
  onCallEnded?: () => void;
}

export function useVoiceChat({
  chatRoomId,
  userId,
  username,
  sendMessage,
  onIncomingCall,
  onCallEnded,
}: UseVoiceChatProps) {
  const [isInCall, setIsInCall] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isRinging, setIsRinging] = useState(false);
  const [callPartnerId, setCallPartnerId] = useState<string | null>(null);
  const [callPartnerUsername, setCallPartnerUsername] = useState<string>("");
  const [incomingOffer, setIncomingOffer] = useState<{offer: RTCSessionDescriptionInit, fromUserId: string, fromUsername: string} | null>(null);

  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const callPartnerIdRef = useRef<string | null>(null);
  const isEndingCallRef = useRef<boolean>(false);

  // ICE servers for NAT traversal
  const iceServers = {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
    ],
  };

  const createPeerConnection = useCallback(() => {
    const pc = new RTCPeerConnection(iceServers);

    pc.onicecandidate = (event) => {
      if (event.candidate && callPartnerIdRef.current) {
        sendMessage({
          type: "webrtc_ice_candidate",
          targetUserId: callPartnerIdRef.current,
          candidate: event.candidate,
        });
      }
    };

    pc.ontrack = (event) => {
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = event.streams[0];
        remoteAudioRef.current.play();
      }
    };

    peerConnectionRef.current = pc;
    return pc;
  }, [sendMessage]);

  const startCall = useCallback(
    async (targetUserId: string, targetUsername: string) => {
      try {
        setIsRinging(true);
        setCallPartnerId(targetUserId);
        setCallPartnerUsername(targetUsername);
        callPartnerIdRef.current = targetUserId;

        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        localStreamRef.current = stream;

        const pc = createPeerConnection();
        stream.getTracks().forEach((track) => {
          pc.addTrack(track, stream);
        });

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        sendMessage({
          type: "webrtc_offer",
          targetUserId,
          offer,
        });

        setIsInCall(true);
        setIsRinging(false);
      } catch (error) {
        console.error("Error starting call:", error);
        setIsRinging(false);
        alert("Failed to access microphone. Please check your permissions.");
      }
    },
    [createPeerConnection, sendMessage]
  );

  const answerCall = useCallback(async () => {
    if (!incomingOffer) return;
    
    try {
      setCallPartnerId(incomingOffer.fromUserId);
      setCallPartnerUsername(incomingOffer.fromUsername);
      callPartnerIdRef.current = incomingOffer.fromUserId;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localStreamRef.current = stream;

      const pc = createPeerConnection();
      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });

      await pc.setRemoteDescription(new RTCSessionDescription(incomingOffer.offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      sendMessage({
        type: "webrtc_answer",
        targetUserId: incomingOffer.fromUserId,
        answer,
      });

      setIsInCall(true);
      setIncomingOffer(null);
    } catch (error) {
      console.error("Error answering call:", error);
      alert("Failed to answer call. Please check your microphone permissions.");
      setIncomingOffer(null);
    }
  }, [incomingOffer, createPeerConnection, sendMessage]);

  const endCall = useCallback((sendNotification = true) => {
    if (isEndingCallRef.current) return;
    isEndingCallRef.current = true;

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }

    if (sendNotification && callPartnerIdRef.current) {
      sendMessage({
        type: "call_ended",
      });
    }

    setIsInCall(false);
    setIsRinging(false);
    setCallPartnerId(null);
    setCallPartnerUsername("");
    setIsMuted(false);
    setIncomingOffer(null);
    callPartnerIdRef.current = null;
    isEndingCallRef.current = false;

    onCallEnded?.();
  }, [sendMessage, onCallEnded]);

  const toggleMute = useCallback(() => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
      }
    }
  }, []);

  const handleWebRTCMessage = useCallback(
    async (data: any) => {
      switch (data.type) {
        case "webrtc_offer":
          setIncomingOffer({
            offer: data.offer,
            fromUserId: data.fromUserId,
            fromUsername: data.fromUsername,
          });
          if (onIncomingCall) {
            onIncomingCall(data.fromUserId, data.fromUsername);
          }
          break;

        case "webrtc_answer":
          if (peerConnectionRef.current && data.answer) {
            await peerConnectionRef.current.setRemoteDescription(
              new RTCSessionDescription(data.answer)
            );
            setIsRinging(false);
          }
          break;

        case "webrtc_ice_candidate":
          if (peerConnectionRef.current && data.candidate) {
            await peerConnectionRef.current.addIceCandidate(
              new RTCIceCandidate(data.candidate)
            );
          }
          break;

        case "call_ended":
          endCall(false);
          break;
      }
    },
    [onIncomingCall, endCall]
  );

  useEffect(() => {
    return () => {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (peerConnectionRef.current) {
        peerConnectionRef.current.close();
      }
    };
  }, []);

  const rejectCall = useCallback(() => {
    if (incomingOffer) {
      // Notify the caller that the call was rejected
      sendMessage({
        type: "call_ended",
      });
    }
    setIncomingOffer(null);
  }, [incomingOffer, sendMessage]);

  return {
    isInCall,
    isMuted,
    isRinging,
    callPartnerUsername,
    incomingOffer,
    startCall,
    answerCall,
    endCall,
    rejectCall,
    toggleMute,
    handleWebRTCMessage,
    remoteAudioRef,
  };
}
