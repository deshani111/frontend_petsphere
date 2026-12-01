"use client";
import type {ReactNode} from "react";
import {MessagesScreen} from "../messaging/messages-screen";
export function BookingMessageGate({role}:{role:"owner"|"sitter";children?:ReactNode}){return <MessagesScreen role={role}/>;}
