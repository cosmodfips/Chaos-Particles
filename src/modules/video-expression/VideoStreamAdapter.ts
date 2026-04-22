export interface StreamAcquireResult {
  stream: MediaStream;
  owned: boolean;
}

export class VideoStreamAdapter {
  private ownedStream: MediaStream | null = null;

  async acquire(preferredStream?: MediaStream | null): Promise<StreamAcquireResult> {
    const preferredVideoTrack = preferredStream?.getVideoTracks?.()[0];
    if (preferredStream && preferredVideoTrack && preferredVideoTrack.readyState === 'live') {
      return { stream: preferredStream, owned: false };
    }

    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: false,
    });

    const videoTracks = stream.getVideoTracks();
    if (videoTracks.length === 0) {
      stream.getTracks().forEach((track) => track.stop());
      throw new Error('未获取到视频轨道，请重新选择共享源');
    }

    this.ownedStream = stream;
    return { stream, owned: true };
  }

  release(): void {
    if (!this.ownedStream) return;
    this.ownedStream.getTracks().forEach((track) => track.stop());
    this.ownedStream = null;
  }
}
