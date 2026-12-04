import {
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import { Link } from "react-router-dom";

import {
    DndContext,
    DragOverlay,
    PointerSensor,
    rectIntersection,
    useDraggable,
    useDroppable,
    useSensor,
    useSensors,
} from "@dnd-kit/core";

import type {
    CollisionDetection,
    DragEndEvent,
} from "@dnd-kit/core";

import { CSS } from "@dnd-kit/utilities";

import type {
    RoadmapResponse,
    TaskResponse,
    TaskStatus,
} from "../types/roadmap";

import {
    getActiveRoadmap,
    generateRoadmap,
    getTaskProgress,
    updateTaskStatus,
} from "../services/roadmapService";

import type {
    TaskProgressResponse,
} from "../services/roadmapService";

import "./RoadmapPage.css";


/*
 * Extract a useful message from the API response.
 *
 * Spring Boot may return either:
 *   { "message": "..." }
 *   { "detail": "..." }
 *   { "error": "..." }
 * or a plain-text response body.
 */
function getTaskUpdateErrorMessage(error: unknown): string {
    if (
        typeof error === "object" &&
        error !== null &&
        "response" in error
    ) {
        const response = (
            error as {
                response?: {
                    status?: number;
                    data?: unknown;
                };
            }
        ).response;

        const status = response?.status;
        const data = response?.data;

        if (typeof data === "string" && data.trim()) {
            return data;
        }

        if (typeof data === "object" && data !== null) {
            const body = data as {
                message?: unknown;
                detail?: unknown;
                error?: unknown;
                title?: unknown;
            };

            for (const value of [
                body.message,
                body.detail,
                body.error,
            ]) {
                if (typeof value === "string" && value.trim()) {
                    return value;
                }
            }

            if (status === 409) {
                return "This project has already been completed.";
            }

            if (status === 401 || status === 403) {
                return "Your session may have expired. Please log in again.";
            }

            if (
                typeof body.title === "string" &&
                body.title.trim()
            ) {
                return body.title;
            }
        }

        if (status === 409) {
            return "This project has already been completed.";
        }

        if (status === 401 || status === 403) {
            return "Your session may have expired. Please log in again.";
        }
    }

    return "Failed to save the task status. Please try again.";
}


const columns: {
    status: TaskStatus;
    title: string;
}[] = [
    {
        status: "TODO",
        title: "To Do",
    },
    {
        status: "IN_PROGRESS",
        title: "In Progress",
    },
    {
        status: "DONE",
        title: "Done",
    },
];


interface RoadmapTask extends TaskResponse {
    milestoneId: number;
    milestoneTitle: string;
    displayOrder: number;
}


const collisionDetectionStrategy: CollisionDetection =
    rectIntersection;


export default function RoadmapPage() {

    const [roadmap, setRoadmap] =
        useState<RoadmapResponse | null>(null);

    const [tasks, setTasks] =
        useState<RoadmapTask[]>([]);

    const [progress, setProgress] =
        useState<TaskProgressResponse | null>(null);

    const [loading, setLoading] =
        useState(true);

    const [error, setError] =
        useState<string | null>(null);

    const [activeTask, setActiveTask] =
        useState<RoadmapTask | null>(null);

    const [updatingTaskId, setUpdatingTaskId] =
        useState<number | null>(null);

    const roadmapGenerationPromise =
        useRef<Promise<RoadmapResponse> | null>(null);


    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 5,
            },
        })
    );


    function flattenTasks(
        data: RoadmapResponse
    ): RoadmapTask[] {

        let displayOrder = 1;

        return data.milestones.flatMap(
            (milestone) =>
                milestone.tasks.map(
                    (task) => {

                        const currentOrder =
                            displayOrder;

                        displayOrder++;

                        return {
                            ...task,
                            milestoneId:
                                milestone.id,
                            milestoneTitle:
                                milestone.title,
                            displayOrder:
                                currentOrder,
                        };
                    }
                )
        );
    }


    async function loadProgress(): Promise<TaskProgressResponse | null> {

        try {

            const progressData =
                await getTaskProgress();

            setProgress(
                progressData
            );

            return progressData;

        } catch (err) {

            console.error(
                "Failed to load task progress:",
                err
            );

            return null;
        }
    }


    useEffect(() => {

        let cancelled = false;


        async function loadRoadmap() {

            try {

                setLoading(true);
                setError(null);


                try {

                    const data =
                        await getActiveRoadmap();


                    if (cancelled) {
                        return;
                    }


                    setRoadmap(data);

                    setTasks(
                        flattenTasks(data)
                    );


                    try {

                        const progressData =
                            await getTaskProgress();


                        if (!cancelled) {

                            setProgress(
                                progressData
                            );
                        }

                    } catch (progressError) {

                        console.error(
                            "Failed to load task progress:",
                            progressError
                        );
                    }


                    return;

                } catch (loadError) {

                    console.log(
                        "No active roadmap found. Generating one...",
                        loadError
                    );
                }


                if (
                    roadmapGenerationPromise.current ===
                    null
                ) {

                    roadmapGenerationPromise.current =
                        generateRoadmap()
                            .catch((generationError) => {

                                roadmapGenerationPromise.current =
                                    null;

                                throw generationError;
                            });
                }


                const generated =
                    await roadmapGenerationPromise.current;


                if (cancelled) {
                    return;
                }


                setRoadmap(
                    generated
                );

                setTasks(
                    flattenTasks(generated)
                );


                try {

                    const progressData =
                        await getTaskProgress();


                    if (!cancelled) {

                        setProgress(
                            progressData
                        );
                    }

                } catch (progressError) {

                    console.error(
                        "Failed to load task progress:",
                        progressError
                    );
                }


            } catch (err) {

                console.error(
                    "Failed to load or generate roadmap:",
                    err
                );


                if (!cancelled) {

                    setError(
                        "Unable to load or generate your roadmap."
                    );
                }


            } finally {

                if (!cancelled) {

                    setLoading(
                        false
                    );
                }
            }
        }


        loadRoadmap();


        return () => {
            cancelled = true;
        };

    }, []);


    const tasksByStatus = useMemo(() => {

        return {

            TODO: tasks.filter(
                (task) =>
                    task.status === "TODO"
            ),

            IN_PROGRESS: tasks.filter(
                (task) =>
                    task.status ===
                    "IN_PROGRESS"
            ),

            DONE: tasks.filter(
                (task) =>
                    task.status === "DONE"
            ),

        };

    }, [tasks]);


    function handleDragStart(event: {
        active: {
            id: string | number;
        };
    }) {

        if (updatingTaskId !== null) {
            return;
        }

        const taskId =
            Number(event.active.id);


        const task =
            tasks.find(
                (item) =>
                    item.id === taskId
            ) ?? null;


        setActiveTask(
            task
        );
    }


    async function handleDragEnd(
        event: DragEndEvent
    ) {

        if (updatingTaskId !== null) {
            setActiveTask(null);
            return;
        }

        const {
            active,
            over,
        } = event;


        setActiveTask(
            null
        );


        if (!over) {
            return;
        }


        const taskId =
            Number(active.id);


        const newStatus =
            String(over.id) as TaskStatus;


        if (
            newStatus !== "TODO" &&
            newStatus !== "IN_PROGRESS" &&
            newStatus !== "DONE"
        ) {
            return;
        }


        const currentTask =
            tasks.find(
                (task) =>
                    task.id === taskId
            );


        if (!currentTask) {
            return;
        }


        if (
            currentTask.status ===
            newStatus
        ) {
            return;
        }


        const previousStatus =
            currentTask.status;


        /*
         * Update the board immediately.
         */
        setTasks(
            (currentTasks) =>
                currentTasks.map(
                    (task) =>
                        task.id === taskId
                            ? {
                                ...task,
                                status:
                                    newStatus,
                            }
                            : task
                )
        );


        setUpdatingTaskId(
            taskId
        );


        try {

            /*
             * Save the new status.
             */
            await updateTaskStatus(
                taskId,
                newStatus
            );


            /*
             * Reload the authoritative progress
             * from the backend.
             *
             * This is what makes:
             *
             * DONE task
             *      ↓
             * project percentage
             *
             * happen immediately.
             */
            const refreshedProgress =
                await loadProgress();

            /*
             * Refresh task statuses from the active roadmap.
             * If the backend has already finalized the project
             * and no longer exposes an active roadmap, retain
             * the successful local status update instead of
             * treating the completed task as a failed save.
             */
            try {

                const refreshedRoadmap =
                    await getActiveRoadmap();

                setRoadmap(
                    refreshedRoadmap
                );

                setTasks(
                    flattenTasks(refreshedRoadmap)
                );

            } catch (roadmapRefreshError) {

                console.info(
                    "Active roadmap refresh skipped after task update:",
                    roadmapRefreshError
                );
            }

            /*
             * If progress could not be refreshed, the optimistic
             * task state remains visible and the progress fallback
             * is calculated from the local task statuses.
             */
            if (refreshedProgress === null) {
                console.warn(
                    "Task saved, but progress could not be refreshed."
                );

                setProgress(null);
            }


        } catch (err) {

            console.error(
                "Failed to update task status:",
                err
            );


            /*
             * Restore the previous status if
             * the backend update failed.
             */
            setTasks(
                (currentTasks) =>
                    currentTasks.map(
                        (task) =>
                            task.id === taskId
                                ? {
                                    ...task,
                                    status:
                                        previousStatus,
                                }
                                : task
                    )
            );


            setError(
                getTaskUpdateErrorMessage(err)
            );


            window.setTimeout(() => {

                setError(
                    null
                );

            }, 4000);


        } finally {

            setUpdatingTaskId(
                null
            );
        }
    }


    function handleDragCancel() {

        setActiveTask(
            null
        );
    }


    if (loading) {

        return (
            <main className="roadmap-state">

                <p>
                    Loading your roadmap...
                </p>

            </main>
        );
    }


    if (!roadmap) {

        return (
            <main className="roadmap-state">

                <h1>
                    No roadmap found.
                </h1>

                <p>
                    {error ??
                        "Select a project and try opening the roadmap again."}
                </p>

                <Link to="/dashboard">
                    Back to dashboard
                </Link>

            </main>
        );
    }


    /*
     * Use backend progress when available.
     *
     * The local fallback prevents the UI from looking
     * broken for the brief period before the progress
     * request finishes.
     */
    const progressPercentage =
        progress?.progressPercentage ??
        (
            tasks.length > 0
                ? Math.round(
                    (
                        tasks.filter(
                            (task) =>
                                task.status ===
                                "DONE"
                        ).length /
                        tasks.length
                    ) *
                    100
                )
                : 0
        );


    const completedTasks =
        progress?.completedTasks ??
        tasks.filter(
            (task) =>
                task.status === "DONE"
        ).length;


    const totalTasks =
        progress?.totalTasks ??
        tasks.length;


    const inProgressTasks =
        progress?.inProgressTasks ??
        tasks.filter(
            (task) =>
                task.status ===
                "IN_PROGRESS"
        ).length;


    const todoTasks =
        progress?.todoTasks ??
        tasks.filter(
            (task) =>
                task.status === "TODO"
        ).length;


    return (
        <main className="roadmap-page">

            <header className="roadmap-header">

                <div className="roadmap-header-left">

                    <Link
                        to="/dashboard"
                        className="roadmap-back"
                    >
                        ← Dashboard
                    </Link>


                    <div className="roadmap-heading">

                        <p className="roadmap-eyebrow">
                            PROJECT ROADMAP
                        </p>


                        <h1>
                            {roadmap.title}
                        </h1>


                        <p className="roadmap-description">
                            {roadmap.description}
                        </p>

                    </div>

                </div>


                <div className="roadmap-summary">

                    <span className="roadmap-difficulty">
                        {roadmap.difficulty}
                    </span>


                    <span>
                        {tasks.length} tasks
                    </span>


                    <span>
                        {
                            roadmap
                                .milestones
                                .length
                        }{" "}
                        milestones
                    </span>

                </div>

            </header>


            {error && (

                <div className="roadmap-error">
                    {error}
                </div>

            )}


            <section className="roadmap-progress-card">

                <div className="roadmap-progress-header">

                    <div>

                        <p className="roadmap-progress-eyebrow">
                            PROJECT PROGRESS
                        </p>


                        <h2>
                            {progressPercentage}%
                            <span>
                                {" "}complete
                            </span>
                        </h2>

                    </div>


                    <div className="roadmap-progress-completed">

                        <strong>
                            {completedTasks}
                        </strong>

                        <span>
                            / {totalTasks} tasks
                            completed
                        </span>

                    </div>

                </div>


                <div
                    className="roadmap-progress-track"
                    role="progressbar"
                    aria-valuenow={
                        progressPercentage
                    }
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Project progress"
                >

                    <div
                        className="roadmap-progress-fill"
                        style={{
                            width:
                                `${progressPercentage}%`,
                        }}
                    />

                </div>


                <div className="roadmap-progress-stats">

                    <div>

                        <span className="progress-stat-number">
                            {todoTasks}
                        </span>

                        <span className="progress-stat-label">
                            To Do
                        </span>

                    </div>


                    <div>

                        <span className="progress-stat-number">
                            {inProgressTasks}
                        </span>

                        <span className="progress-stat-label">
                            In Progress
                        </span>

                    </div>


                    <div>

                        <span className="progress-stat-number">
                            {completedTasks}
                        </span>

                        <span className="progress-stat-label">
                            Done
                        </span>

                    </div>

                </div>

            </section>


            <section className="milestone-strip">

                {roadmap.milestones.map(
                    (milestone) => {

                        const milestoneTasks =
                            tasks.filter(
                                (task) =>
                                    task.milestoneId ===
                                    milestone.id
                            );


                        const completedMilestoneTasks =
                            milestoneTasks.filter(
                                (task) =>
                                    task.status ===
                                    "DONE"
                            ).length;


                        return (
                            <article
                                className="milestone-summary"
                                key={
                                    milestone.id
                                }
                            >

                                <span className="milestone-number">
                                    {String(
                                        milestone
                                            .milestoneOrder
                                    ).padStart(
                                        2,
                                        "0"
                                    )}
                                </span>


                                <div>

                                    <h3>
                                        {
                                            milestone.title
                                        }
                                    </h3>


                                    <p>
                                        {
                                            completedMilestoneTasks
                                        }
                                        /
                                        {
                                            milestoneTasks.length
                                        }{" "}
                                        tasks
                                        complete
                                    </p>

                                </div>

                            </article>
                        );
                    }
                )}

            </section>


            <DndContext
                sensors={sensors}
                collisionDetection={
                    collisionDetectionStrategy
                }
                onDragStart={
                    handleDragStart
                }
                onDragEnd={
                    handleDragEnd
                }
                onDragCancel={
                    handleDragCancel
                }
            >

                <section
                    className="roadmap-board"
                    aria-label="Project task board"
                >

                    {columns.map(
                        (column) => (

                            <BoardColumn
                                key={
                                    column.status
                                }
                                status={
                                    column.status
                                }
                                title={
                                    column.title
                                }
                                tasks={
                                    tasksByStatus[
                                        column.status
                                    ]
                                }
                                updatingTaskId={
                                    updatingTaskId
                                }
                            />

                        )
                    )}

                </section>


                <DragOverlay>

                    {activeTask ? (

                        <div className="drag-overlay-card">

                            <TaskVisual
                                task={
                                    activeTask
                                }
                                isDragging
                            />

                        </div>

                    ) : null}

                </DragOverlay>

            </DndContext>

        </main>
    );
}


interface BoardColumnProps {
    status: TaskStatus;
    title: string;
    tasks: RoadmapTask[];
    updatingTaskId: number | null;
}


function BoardColumn({
    status,
    title,
    tasks,
    updatingTaskId,
}: BoardColumnProps) {

    const {
        setNodeRef,
        isOver,
    } = useDroppable({
        id: status,
        data: {
            type: "column",
            status,
        },
    });


    return (
        <section
            ref={setNodeRef}
            className={`board-column board-column-${status.toLowerCase()} ${
                isOver
                    ? "board-column-over"
                    : ""
            }`}
            data-column-status={status}
        >

            <header className="board-column-header">

                <div>

                    <span className="board-column-marker" />

                    <h2>
                        {title}
                    </h2>

                </div>


                <span className="task-count">
                    {tasks.length}
                </span>

            </header>


            <div className="board-task-list">

                {tasks.length === 0 ? (

                    <div className="empty-column">

                        <span>
                            ✦
                        </span>

                        <p>
                            Drop a task here.
                        </p>

                    </div>

                ) : (

                    tasks.map(
                        (task) => (

                            <DraggableTaskCard
                                key={
                                    task.id
                                }
                                task={
                                    task
                                }
                                updating={
                                    updatingTaskId ===
                                    task.id
                                }
                            />

                        )
                    )

                )}

            </div>

        </section>
    );
}


function DraggableTaskCard({
    task,
    updating = false,
}: {
    task: RoadmapTask;
    updating?: boolean;
}) {

    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        isDragging,
    } = useDraggable({
        id: task.id,
    });


    const style = {
        transform:
            CSS.Translate.toString(
                transform
            ),
        touchAction: "none",
    };


    return (
        <article
            ref={setNodeRef}
            style={style}
            className={`roadmap-task-card ${
                isDragging
                    ? "roadmap-task-card-dragging"
                    : ""
            } ${
                updating
                    ? "roadmap-task-card-updating"
                    : ""
            }`}
            {...listeners}
            {...attributes}
        >

            <TaskVisual
                task={task}
            />


            {updating && (

                <span className="task-saving">
                    Saving...
                </span>

            )}

        </article>
    );
}


function TaskVisual({
    task,
    isDragging = false,
}: {
    task: RoadmapTask;
    isDragging?: boolean;
}) {

    return (
        <div
            className={
                isDragging
                    ? "roadmap-task-card roadmap-task-card-dragging"
                    : ""
            }
        >

            <div className="task-card-top">

                <span className="task-id">
                    #
                    {String(
                        task.displayOrder
                    ).padStart(
                        2,
                        "0"
                    )}
                </span>


                <span className="task-status-dot" />

            </div>


            <h3>
                {task.title}
            </h3>


            <p className="task-milestone">
                {
                    task.milestoneTitle
                }
            </p>


            {task.description && (

                <p className="task-description">
                    {
                        task.description
                    }
                </p>

            )}

        </div>
    );
}