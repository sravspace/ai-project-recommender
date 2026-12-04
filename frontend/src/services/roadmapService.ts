
import api from "../api/axios";

import type {
    RoadmapResponse,
    TaskStatus,
} from "../types/roadmap";


export async function getActiveRoadmap(): Promise<RoadmapResponse> {

    const response =
        await api.get<RoadmapResponse>(
            "/roadmap/active"
        );

    return response.data;
}


export async function generateRoadmap(): Promise<RoadmapResponse> {

    const response =
        await api.post<RoadmapResponse>(
            "/roadmap/generate"
        );

    return response.data;
}


/*
 * Project progress returned by the backend.
 *
 * Progress is calculated from the current task
 * statuses, so there is no separate progress value
 * that can become stale.
 */
export interface TaskProgressResponse {

    totalTasks: number;

    completedTasks: number;

    inProgressTasks: number;

    todoTasks: number;

    progressPercentage: number;
}


export async function getTaskProgress(): Promise<TaskProgressResponse> {

    const response =
        await api.get<TaskProgressResponse>(
            "/tasks/progress"
        );

    return response.data;
}


export interface UpdateTaskStatusResponse {

    id: number;

    status: TaskStatus;

    updatedAt: string;
}


export async function updateTaskStatus(
    taskId: number,
    status: TaskStatus
): Promise<UpdateTaskStatusResponse> {

    const response =
        await api.patch<UpdateTaskStatusResponse>(
            `/tasks/${taskId}/status`,
            {
                status,
            }
        );

    return response.data;
}


/* =========================
   PROJECT HISTORY
   ========================= */

export interface ProjectHistoryResponse {

    id: number;

    title: string;

    description: string | null;

    difficulty: string | null;

    startedAt: string | null;

    completedAt: string;

    skillsGained: string[];
}


export interface ProjectHistoryStatsResponse {

    completedProjects: number;

    totalSkillGains: number;
}


export async function getProjectHistory(): Promise<
    ProjectHistoryResponse[]
> {

    const response =
        await api.get<ProjectHistoryResponse[]>(
            "/project-history"
        );

    return response.data;
}


export async function getProjectHistoryStats(): Promise<
    ProjectHistoryStatsResponse
> {

    const response =
        await api.get<ProjectHistoryStatsResponse>(
            "/project-history/stats"
        );

    return response.data;
}