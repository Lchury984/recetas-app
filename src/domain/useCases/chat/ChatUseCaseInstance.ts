import { ChatUseCase } from "./ChatUseCase";

// Instancia única global
let chatUseCaseInstance: ChatUseCase | null = null;

export const getChatUseCaseInstance = (): ChatUseCase => {
    if (!chatUseCaseInstance) {
        chatUseCaseInstance = new ChatUseCase();
    }
    return chatUseCaseInstance;
};