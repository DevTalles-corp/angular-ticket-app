import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { WebSocketService } from '../../web-sockets/services/websocket.service';
import { Ticket } from '../../types';

@Component({
  selector: 'app-desk-page',
  imports: [RouterModule],
  templateUrl: './desk-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeskPage implements OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly websocketService = inject(WebSocketService);

  protected readonly deskId = computed(() => {
    const routeDeskNumber = this.route.snapshot.paramMap.get('deskNumber') ?? '1';
    const parsedDeskNumber = +routeDeskNumber;
    return Number.isFinite(parsedDeskNumber) && parsedDeskNumber > 0 ? parsedDeskNumber : 1;
  });

  protected readonly queueCount = signal(0);
  protected readonly currentTicketId = signal<string | null>(null); // null
  protected readonly recentTickets = signal<Ticket[]>([
    // { id: 'A-001', category: 'normal' },
    // { id: 'A-002', category: 'priority' },
    // { id: 'A-003', category: 'normal' },
    // { id: 'A-004', category: 'priority' },
    // { id: 'A-005', category: 'normal' },
    // { id: 'A-006', category: 'priority' },
  ]);

  protected readonly canTakeNextTicket = computed(() => this.queueCount() > 0);
  protected readonly canFinishAttention = computed(() => this.currentTicketId() !== null);

  private onMessage$ = this.websocketService.onMessage.subscribe((message) => {
    switch (message.type) {
      case 'QUEUE_STATE':
        this.queueCount.set(message.payload.state.pendingTotal.combined);
        break;

      case 'NEXT_TICKET_ASSIGNED':
        if (message.payload.ticket) {
          this.recentTickets.update((prev) => [message.payload.ticket!, ...prev].slice(0, 8));
        }
        this.currentTicketId.set(message.payload.ticket?.id || null);
        break;
    }
  });

  ngOnDestroy(): void {
    this.onMessage$.unsubscribe();
  }

  public takeNextTicket(forceNormalTicket: boolean) {
    // request next ticket
    this.websocketService.sendMessage({
      type: 'REQUEST_NEXT_TICKET',
      payload: {
        deskNumber: this.deskId(),
        forceNormalTicket: forceNormalTicket,
      },
    });
  }
}
