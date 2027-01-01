import {useCallback, useEffect, useRef, useState} from 'react';
import type {
  CommunityMember,
  CommunityMessage,
  CommunityStatus,
  CoopInvite,
  CoopPose,
  FriendRequest,
  FriendSummary,
} from '../types';

export interface CoopSpeechEvent {
  id: string;
  fromUserId: string;
  fromUsername: string;
  fromBuddyName: string;
  source: 'voice' | 'chat';
  text: string;
  at: number;
}

export interface CommunitySocketState {
  connected: boolean;
  joined: boolean;
  totalWings: number;
  totalMembers: number;
  onlineCount: number;
  members: CommunityMember[];
  messages: CommunityMessage[];
  friends: FriendSummary[];
  friendRequests: FriendRequest[];
  pendingCoopInvite: CoopInvite | null;
  activeCoopRoom: {roomId: string; partnerUserId: string; partnerName: string} | null;
  partnerCoopPose: CoopPose | null;
  lastCoopSpeech: CoopSpeechEvent | null;
  moderationNotice: string | null;
}

export function useCommunitySocket(authToken: string | null) {
  const [state, setState] = useState<CommunitySocketState>({
    connected: false,
    joined: false,
    totalWings: 1,
    totalMembers: 0,
    onlineCount: 0,
    members: [],
    messages: [],
    friends: [],
    friendRequests: [],
    pendingCoopInvite: null,
    activeCoopRoom: null,
    partnerCoopPose: null,
    lastCoopSpeech: null,
    moderationNotice: null,
  });

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const unmountedRef = useRef(false);

  const send = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  useEffect(() => {
    unmountedRef.current = false;
    if (!authToken) {
      setState((prev) => ({...prev, connected: false}));
      return;
    }

    const connect = () => {
      if (unmountedRef.current) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws/community?token=${encodeURIComponent(authToken)}`;
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        if (unmountedRef.current) return;
        setState((prev) => ({...prev, connected: true}));
      };

      ws.onmessage = (ev) => {
        let data: Record<string, unknown>;
        try {
          data = JSON.parse(String(ev.data));
        } catch {
          return;
        }
        const type = String(data.type || '');

        if (type === 'community:snapshot') {
          const allMsgs = Array.isArray(data.allRecentMessages)
            ? (data.allRecentMessages as CommunityMessage[])
            : Array.isArray(data.messages)
              ? (data.messages as CommunityMessage[])
              : [];
          setState((prev) => ({
            ...prev,
            joined: Boolean(data.joined),
            totalWings: typeof data.totalWings === 'number' ? data.totalWings : 1,
            totalMembers: typeof data.totalMembers === 'number' ? data.totalMembers : 0,
            onlineCount: typeof data.onlineCount === 'number' ? data.onlineCount : 0,
            members: Array.isArray(data.members) ? (data.members as CommunityMember[]) : [],
            messages: allMsgs,
            friends: Array.isArray(data.friends) ? (data.friends as FriendSummary[]) : [],
            friendRequests: Array.isArray(data.friendRequests)
              ? (data.friendRequests as FriendRequest[])
              : [],
          }));
          return;
        }

        if (type === 'community:member_upsert') {
          const member = data.member as CommunityMember | undefined;
          if (!member) return;
          setState((prev) => {
            const exists = prev.members.some((m) => m.userId === member.userId);
            const nextMembers = exists
              ? prev.members.map((m) => (m.userId === member.userId ? {...m, ...member} : m))
              : [...prev.members, member];
            return {
              ...prev,
              members: nextMembers,
              totalMembers: nextMembers.length,
              totalWings: typeof data.totalWings === 'number' ? data.totalWings : prev.totalWings,
              onlineCount: typeof data.onlineCount === 'number' ? data.onlineCount : prev.onlineCount,
            };
          });
          return;
        }

        if (type === 'community:message') {
          const message = data.message as CommunityMessage | undefined;
          if (!message) return;
          setState((prev) => {
            if (prev.messages.some((m) => m.id === message.id)) return prev;
            const nextMsgs = [...prev.messages, message].slice(-180);
            // Attach short-lived speech bubble onto the sender's Smiley!
            const nextMembers =
              message.kind === 'system'
                ? prev.members
                : prev.members.map((m) =>
                    m.userId === message.fromUserId
                      ? {...m, lastBubble: {text: message.text, at: Date.now()}}
                      : m,
                  );
            return {...prev, messages: nextMsgs, members: nextMembers};
          });
          return;
        }

        if (type === 'friend:update') {
          setState((prev) => ({
            ...prev,
            friends: Array.isArray(data.friends) ? (data.friends as FriendSummary[]) : prev.friends,
            friendRequests: Array.isArray(data.friendRequests)
              ? (data.friendRequests as FriendRequest[])
              : prev.friendRequests,
          }));
          return;
        }

        if (type === 'coop:invite_received') {
          const invite = data.invite as CoopInvite | undefined;
          if (!invite) return;
          setState((prev) => ({...prev, pendingCoopInvite: invite}));
          return;
        }

        if (type === 'coop:started') {
          const roomId = String(data.roomId || '');
          const partnerUserId = String(data.partnerUserId || '');
          const partnerName = String(data.partnerName || 'Friend');
          setState((prev) => ({
            ...prev,
            pendingCoopInvite: null,
            activeCoopRoom: {roomId, partnerUserId, partnerName},
            partnerCoopPose: null,
          }));
          return;
        }

        if (type === 'coop:pose') {
          const pose = data.pose as CoopPose | undefined;
          if (!pose) return;
          setState((prev) => ({...prev, partnerCoopPose: pose}));
          return;
        }

        if (type === 'coop:heard') {
          const text = typeof data.text === 'string' ? data.text.trim() : '';
          if (!text) return;
          const ev: CoopSpeechEvent = {
            id: String(data.id || `${Date.now()}-${Math.random()}`),
            fromUserId: String(data.fromUserId || ''),
            fromUsername: String(data.fromUsername || 'Friend'),
            fromBuddyName: String(data.fromBuddyName || 'Smiley'),
            source: data.source === 'voice' ? 'voice' : 'chat',
            text,
            at: typeof data.at === 'number' ? data.at : Date.now(),
          };
          setState((prev) => ({...prev, lastCoopSpeech: ev}));
          return;
        }

        if (type === 'coop:blocked' || type === 'community:blocked') {
          const message =
            typeof data.message === 'string' && data.message.trim()
              ? data.message
              : 'Please keep chat friendly — no swearing!';
          setState((prev) => ({...prev, moderationNotice: message}));
          return;
        }

        if (type === 'coop:ended') {
          setState((prev) => ({
            ...prev,
            activeCoopRoom: null,
            partnerCoopPose: null,
            lastCoopSpeech: null,
          }));
        }
      };

      ws.onclose = () => {
        if (unmountedRef.current) return;
        setState((prev) => ({...prev, connected: false}));
        if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = window.setTimeout(connect, 2400);
      };

      ws.onerror = () => {
        try {
          ws.close();
        } catch {
          // Ignore
        }
      };
    };

    connect();
    return () => {
      unmountedRef.current = true;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // Ignore
        }
        wsRef.current = null;
      }
    };
  }, [authToken]);

  const joinCommunity = useCallback(() => send({type: 'community:join'}), [send]);
  const syncProfile = useCallback(() => send({type: 'community:sync_profile'}), [send]);
  const moveSelf = useCallback(
    (x: number, z: number, yaw: number, wingIndex: number) =>
      send({type: 'community:move', x, z, yaw, wingIndex}),
    [send],
  );
  const setStatus = useCallback(
    (status: CommunityStatus, extra?: {seat?: number; bubble?: string}) =>
      send({type: 'community:status', status, ...(extra || {})}),
    [send],
  );
  const switchWing = useCallback(
    (wingIndex: number) => send({type: 'community:switch_wing', wingIndex}),
    [send],
  );
  const sendChat = useCallback((text: string) => send({type: 'community:chat', text}), [send]);
  const triggerSmileyTalk = useCallback(
    (targetUserId: string) => send({type: 'community:smiley_talk', targetUserId}),
    [send],
  );
  const sendFriendRequest = useCallback(
    (targetUserId: string) => send({type: 'friend:request', targetUserId}),
    [send],
  );
  const respondFriendRequest = useCallback(
    (requestId: string, accept: boolean) =>
      send({type: accept ? 'friend:accept' : 'friend:decline', requestId}),
    [send],
  );
  const inviteToCoop = useCallback(
    (targetUserId: string) => send({type: 'coop:invite', targetUserId}),
    [send],
  );
  const respondCoopInvite = useCallback(
    (invite: CoopInvite, accepted: boolean) => {
      send({type: 'coop:respond', roomId: invite.roomId, fromUserId: invite.fromUserId, accepted});
      if (!accepted) {
        setState((prev) => ({...prev, pendingCoopInvite: null}));
      }
    },
    [send],
  );
  const sendCoopPose = useCallback(
    (pose: {
      x: number;
      y: number;
      z: number;
      yaw: number;
      bx: number;
      by: number;
      bz: number;
      byaw: number;
      pingText?: string;
      pingAt?: number;
    }) => send({type: 'coop:pose', ...pose}),
    [send],
  );
  const sendCoopSpeech = useCallback(
    (text: string, source: 'voice' | 'chat') => send({type: 'coop:say', text, source}),
    [send],
  );
  const clearModerationNotice = useCallback(
    () => setState((prev) => ({...prev, moderationNotice: null})),
    [],
  );
  const leaveCoop = useCallback(() => {
    send({type: 'coop:leave'});
    setState((prev) => ({
      ...prev,
      activeCoopRoom: null,
      partnerCoopPose: null,
      lastCoopSpeech: null,
    }));
  }, [send]);

  return {
    ...state,
    joinCommunity,
    syncProfile,
    moveSelf,
    setStatus,
    switchWing,
    sendChat,
    triggerSmileyTalk,
    sendFriendRequest,
    respondFriendRequest,
    inviteToCoop,
    respondCoopInvite,
    sendCoopPose,
    sendCoopSpeech,
    clearModerationNotice,
    leaveCoop,
  };
}
