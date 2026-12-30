import { BaseService } from '../base.service.js';
import { ApiResult } from '../../types/api.js';
import {
  AdminSettingGroup,
  AdminSetting,
  AdminSettingUpdateRequest,
} from '../../types/index.js';
import { RequestOptions } from '../../types/request.js';

/**
 * WooCommerce REST API Settings Service
 *
 * Manages settings through the WooCommerce REST API (wp-json/wc/v3/settings)
 */
export class AdminSettingService extends BaseService {
  private readonly endpoint = 'wp-json/wc/v3/settings';

  /**
   * List setting groups
   */
  async listGroups(
    options?: RequestOptions
  ): Promise<ApiResult<AdminSettingGroup[]>> {
    const url = `/${this.endpoint}`;

    const { data, error } = await this.http.get<AdminSettingGroup[]>(
      url,
      options
    );
    return { data, error };
  }

  /**
   * List settings in a group
   */
  async listSettings(
    groupId: string,
    options?: RequestOptions
  ): Promise<ApiResult<AdminSetting[]>> {
    const url = `/${this.endpoint}/${groupId}`;

    const { data, error } = await this.http.get<AdminSetting[]>(url, options);
    return { data, error };
  }

  /**
   * Get single setting
   */
  async getSetting(
    groupId: string,
    settingId: string,
    options?: RequestOptions
  ): Promise<ApiResult<AdminSetting>> {
    const url = `/${this.endpoint}/${groupId}/${settingId}`;

    const { data, error } = await this.http.get<AdminSetting>(url, options);
    return { data, error };
  }

  /**
   * Update a setting
   */
  async updateSetting(
    groupId: string,
    settingId: string,
    setting: AdminSettingUpdateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminSetting>> {
    const url = `/${this.endpoint}/${groupId}/${settingId}`;
    const { data, error } = await this.http.put<
      AdminSetting,
      AdminSettingUpdateRequest
    >(url, setting, options);

    return { data, error };
  }

  /**
   * Batch update settings in a group
   *
   * The response only has the operations that were sent.
   */
  async batchUpdateSettings(
    groupId: string,
    operations: {
      update?: Array<AdminSettingUpdateRequest & { id: string }>;
    },
    options?: RequestOptions
  ): Promise<ApiResult<{ update?: AdminSetting[] }>> {
    const url = `/${this.endpoint}/${groupId}/batch`;
    const { data, error } = await this.http.post<
      { update?: AdminSetting[] },
      typeof operations
    >(url, operations, options);

    return { data, error };
  }

  /**
   * Batch update multiple settings across groups
   *
   * The response only has the operations that were sent.
   */
  async batchUpdate(
    operations: {
      update?: Array<AdminSettingUpdateRequest & { group: string; id: string }>;
    },
    options?: RequestOptions
  ): Promise<ApiResult<{ update?: AdminSetting[] }>> {
    const url = `/${this.endpoint}/batch`;
    const { data, error } = await this.http.post<
      { update?: AdminSetting[] },
      typeof operations
    >(url, operations, options);

    return { data, error };
  }
}
