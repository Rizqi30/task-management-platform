import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";

export enum EventSource {
    BACKEND = 'BACKEND',
    FRONTEND = 'FRONTEND',
}

export type EventDocument = HydratedDocument<Event>

@Schema({
    collection: 'events',
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
})

export class Event {
    @Prop({ required: true, trim: true})
    eventName: string;

    @Prop({ type: String, default: null })
    userId: string | null;

    @Prop({
        type: String,
        enum: Object.values(EventSource),
        required: true,
    })
    source: EventSource;

    @Prop({ type: MongooseSchema.Types.Mixed, default: {} })
    properties: Record<string, unknown>;

    @Prop({ type: MongooseSchema.Types.Mixed, default: {} })
    metadata: Record<string, unknown>;

    createdAt: Date;
}

export const EventSchema = SchemaFactory.createForClass(Event)

EventSchema.index({ eventName: 1, createdAt: -1 });
EventSchema.index({ userId: 1, createdAt: -1 });
EventSchema.index({ createdAt: -1 });