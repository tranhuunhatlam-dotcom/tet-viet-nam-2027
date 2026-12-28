// MapLoadingManager: Quản lý vòng đời tải/dựng/hủy bản đồ 3D thực tế
// Trạng thái: 'idle' | 'loading' | 'ready' | 'error'
// Chỉ gọi dispose map cũ SAU KHI map mới dựng thành công; có fallback nếu map mới lỗi.

export const LOADING_STATES = {
  IDLE: 'idle',
  LOADING: 'loading',
  READY: 'ready',
  ERROR: 'error',
};

export class MapLoadingManager {
  constructor(onStatusChange = () => {}) {
    this.status = LOADING_STATES.IDLE;
    this.error = null;
    this.currentHandle = null;
    this.onStatusChange = onStatusChange;
  }

  _setStatus(status, error = null) {
    this.status = status;
    this.error = error;
    this.onStatusChange({ status, error });
  }

  /**
   * @param {Function} buildFn - Hàm dựng map mới, trả về handle có phương thức dispose()
   * @param {Function|null} fallbackBuildFn - Hàm dựng map legacy dự phòng nếu buildFn lỗi
   */
  transitionTo(buildFn, fallbackBuildFn = null) {
    this._setStatus(LOADING_STATES.LOADING, null);
    const previousHandle = this.currentHandle;

    try {
      const nextHandle = buildFn();
      if (!nextHandle) {
        throw new Error('Map builder did not return a valid engine/map handle.');
      }
      this.currentHandle = nextHandle;

      // Chỉ giải phóng tài nguyên map cũ sau khi map mới đã dựng thành công
      if (previousHandle && typeof previousHandle.dispose === 'function') {
        previousHandle.dispose();
      }

      this._setStatus(LOADING_STATES.READY, null);
      return { ok: true, usedFallback: false, handle: nextHandle };
    } catch (err) {
      if (typeof fallbackBuildFn === 'function') {
        try {
          const fallbackHandle = fallbackBuildFn();
          this.currentHandle = fallbackHandle;
          if (previousHandle && typeof previousHandle.dispose === 'function') {
            previousHandle.dispose();
          }
          this._setStatus(LOADING_STATES.READY, err?.message || 'Fallback map activated');
          return { ok: true, usedFallback: true, handle: fallbackHandle, error: err };
        } catch (fallbackErr) {
          this._setStatus(LOADING_STATES.ERROR, fallbackErr?.message || 'Failed to load map');
          return { ok: false, error: fallbackErr };
        }
      }

      this._setStatus(LOADING_STATES.ERROR, err?.message || 'Failed to load map');
      return { ok: false, error: err };
    }
  }

  disposeCurrent() {
    if (this.currentHandle && typeof this.currentHandle.dispose === 'function') {
      this.currentHandle.dispose();
    }
    this.currentHandle = null;
    this._setStatus(LOADING_STATES.IDLE, null);
  }
}
