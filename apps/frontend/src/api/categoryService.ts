import api from './client';

const API_BASE = '/api/v1';

export interface ApiCategoryResponse {
  id: string;
  name: string;
  type: 'INCOME' | 'EXPENSE';
  emoji?: string;
  colorClass?: string;
  recurring?: boolean;
  active: boolean;
  budget?: number;
  createdAt?: string;
  parentCategoryId?: string;
  subcategories?: ApiCategoryResponse[];
}

export interface MerchantSummary {
  name: string;
  amount: number;
  transactionCount: number;
}

export interface MonthlySpent {
  year: number;
  month: number; // 1-12
  spent: number;
}

export interface ApiCategorySummaryResponse {
  id: string;
  name: string;
  type: 'INCOME' | 'EXPENSE';
  emoji?: string;
  colorClass?: string;
  recurring?: boolean;
  active: boolean;
  budget?: number;
  createdAt?: string;
  spent?: number;
  outcome?: string;
  parentCategoryId?: string;
  merchants?: MerchantSummary[];
  subcategories?: ApiCategorySummaryResponse[];
  monthlyHistory?: MonthlySpent[];
}

export interface Category {
  id: string;
  name: string;
  type: 'INCOME' | 'EXPENSE';
  emoji?: string;
  colorClass?: string;
  recurring: boolean;
  active: boolean;
  parentCategoryId?: string;
  subcategories?: Category[];
  spent: number;
  budget: number;
  createdAt?: string;
  color: string;
  outcome?: string;
  merchants?: MerchantSummary[];
  monthlyHistory?: MonthlySpent[];
}

export interface DeleteCategoryResult {
  categoryId: string;
  outcome: 'DELETED' | 'DEACTIVATED';
  active: boolean;
  message: string;
}

export interface CreateCategoryRequest {
  name: string;
  type: 'INCOME' | 'EXPENSE';
  emoji?: string;
  colorClass?: string;
  recurring?: boolean;
  budget?: number;
  parentCategoryId?: string;
}

export interface UpdateCategoryRequest {
  name?: string;
  emoji?: string;
  colorClass?: string;
  recurring?: boolean;
  type?: 'INCOME' | 'EXPENSE';
  budget?: number;
}

class CategoryService {
  private mapCategory(category: ApiCategoryResponse): Category {
    return {
      id: category.id,
      name: category.name,
      type: category.type,
      emoji: category.emoji,
      colorClass: category.colorClass,
      recurring: category.recurring === true,
      active: category.active,
      parentCategoryId: category.parentCategoryId,
      subcategories: (category.subcategories ?? []).map((subcategory) => this.mapCategory(subcategory)),
      spent: 0,
      budget: typeof category.budget === 'number' ? category.budget : 0,
      createdAt: category.createdAt,
      color: category.colorClass || '#4e617d',
    };
  }

  private mapCategorySummary(category: ApiCategorySummaryResponse): Category {
    return {
      id: category.id,
      name: category.name,
      type: category.type,
      emoji: category.emoji,
      colorClass: category.colorClass,
      recurring: category.recurring === true,
      active: category.active,
      parentCategoryId: category.parentCategoryId,
      subcategories: (category.subcategories ?? []).map((subcategory) => this.mapCategorySummary(subcategory)),
      spent: typeof category.spent === 'number' ? category.spent : 0,
      budget: typeof category.budget === 'number' ? category.budget : 0,
      createdAt: category.createdAt,
      color: category.colorClass || '#4e617d',
      outcome: category.outcome,
      merchants: category.merchants ?? [],
      monthlyHistory: category.monthlyHistory ?? [],
    };
  }

  /**
   * List all top-level categories for an environment
   */
  async listCategories(environmentId: string): Promise<Category[]> {
    try {
      const response = await api.get<ApiCategoryResponse[] | unknown>(`${API_BASE}/environments/${environmentId}/categories`);
      if (!Array.isArray(response.data)) {
        throw new Error('Category list response was not an array');
      }
      return response.data.map((category) => this.mapCategory(category));
    } catch (error) {
      console.error('Failed to list categories:', error);
      throw error;
    }
  }

  async listCategorySummaries(environmentId: string): Promise<Category[]> {
    try {
      const response = await api.get<ApiCategorySummaryResponse[] | unknown>(`${API_BASE}/environments/${environmentId}/categories/summary`);
      if (!Array.isArray(response.data)) {
        throw new Error('Category summary response was not an array');
      }
      return response.data.map((category) => this.mapCategorySummary(category));
    } catch (error) {
      console.error('Failed to list category summaries:', error);
      throw error;
    }
  }

  /**
   * Get a specific category with all its subcategories
   */
  async getCategory(environmentId: string, categoryId: string): Promise<Category> {
    try {
      const response = await api.get<ApiCategoryResponse>(
        `${API_BASE}/environments/${environmentId}/categories/${categoryId}`
      );
      return this.mapCategory(response.data);
    } catch (error) {
      console.error(`Failed to get category ${categoryId}:`, error);
      throw error;
    }
  }

  /**
   * Create a new top-level category or subcategory
   */
  async createCategory(
    environmentId: string,
    request: CreateCategoryRequest
  ): Promise<Category> {
    try {
      const response = await api.post<ApiCategoryResponse>(
        `${API_BASE}/environments/${environmentId}/categories`,
        request
      );
      return this.mapCategory(response.data);
    } catch (error) {
      console.error('Failed to create category:', error);
      throw error;
    }
  }

  /**
   * Update an existing category
   */
  async updateCategory(
    environmentId: string,
    categoryId: string,
    request: UpdateCategoryRequest
  ): Promise<Category> {
    try {
      const response = await api.put<ApiCategoryResponse>(
        `${API_BASE}/environments/${environmentId}/categories/${categoryId}`,
        request
      );
      return this.mapCategory(response.data);
    } catch (error) {
      console.error(`Failed to update category ${categoryId}:`, error);
      throw error;
    }
  }

  /**
   * Delete a category. Used categories are archived; unused categories are deleted.
   */
  async deleteCategory(environmentId: string, categoryId: string): Promise<DeleteCategoryResult> {
    try {
      const response = await api.delete<DeleteCategoryResult>(`${API_BASE}/environments/${environmentId}/categories/${categoryId}`);
      return response.data;
    } catch (error) {
      console.error(`Failed to delete category ${categoryId}:`, error);
      throw error;
    }
  }

  /**
   * Create a subcategory under a parent
   */
  async createSubcategory(
    environmentId: string,
    parentCategoryId: string,
    request: CreateCategoryRequest
  ): Promise<Category> {
    return this.createCategory(environmentId, {
      ...request,
      parentCategoryId,
    });
  }

  /**
   * Update a subcategory
   */
  async updateSubcategory(
    environmentId: string,
    subcategoryId: string,
    request: UpdateCategoryRequest
  ): Promise<Category> {
    return this.updateCategory(environmentId, subcategoryId, request);
  }

  /**
   * Delete a subcategory
   */
  async deleteSubcategory(
    environmentId: string,
    subcategoryId: string
  ): Promise<DeleteCategoryResult> {
    return this.deleteCategory(environmentId, subcategoryId);
  }
}

export default new CategoryService();
