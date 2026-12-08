'use client';
import { useMutation } from '@tanstack/react-query';
import { testKnowledge } from '../api';
export function usePlayground(){return useMutation({mutationFn:testKnowledge,gcTime:0});}
