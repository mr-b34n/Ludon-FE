import { createRouter, RouterProvider } from '@tanstack/react-router'
import { QueryClientProvider } from '@tanstack/react-query'
import { IconContext } from '@phosphor-icons/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import { queryClient } from './shared/lib/queryClient'
import { routeTree } from './routeTree.gen'
import './App.css'
import { useEffect } from 'react';
import { useAuthStore } from './features/auth';
import {
    GlobalErrorBoundary,
    NotFoundFallback,
    RouteErrorFallback,
} from './shared/components/ui/GlobalErrorBoundary';

const router = createRouter({
    routeTree,
    defaultErrorComponent: RouteErrorFallback,
    defaultNotFoundComponent: NotFoundFallback,
});
const ICON_CONTEXT_VALUE = { weight: 'fill' as const };

declare module '@tanstack/react-router' {
    interface Register {
        router: typeof router
    }
}

const App = () => {
    const initializeAuth = useAuthStore((state) => state.initializeAuth);

    useEffect(() => {
        initializeAuth();
    }, [initializeAuth]);

    return (
        <GlobalErrorBoundary>
            <IconContext.Provider value={ICON_CONTEXT_VALUE}>
                <QueryClientProvider client={queryClient}>
                    <RouterProvider router={router} />
                </QueryClientProvider>
            </IconContext.Provider>
            <SpeedInsights />
        </GlobalErrorBoundary>
    )
}

export default App
