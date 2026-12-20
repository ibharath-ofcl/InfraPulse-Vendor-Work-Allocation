package com.infrapulse.modules.smartbid.entity;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "bid_boq_items", uniqueConstraints = {
    @UniqueConstraint(name = "uk_bid_boq_item", columnNames = {"bid_id", "tender_boq_item_id"})
})
public class BidBoqItem {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "bid_id", nullable = false)
    private ContractorBid bid;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tender_boq_item_id", nullable = false)
    private TenderBoqItem tenderBoqItem;

    @Column(name = "quoted_unit_price", precision = 18, scale = 2, nullable = false)
    private BigDecimal quotedUnitPrice;

    @Column(name = "quoted_quantity", precision = 15, scale = 3, nullable = false)
    private BigDecimal quotedQuantity;

    @Column(name = "quoted_total", precision = 18, scale = 2, nullable = false)
    private BigDecimal quotedTotal;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    public BidBoqItem() {
        this.id = UUID.randomUUID().toString();
    }

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public ContractorBid getBid() { return bid; }
    public void setBid(ContractorBid bid) { this.bid = bid; }
    public TenderBoqItem getTenderBoqItem() { return tenderBoqItem; }
    public void setTenderBoqItem(TenderBoqItem tenderBoqItem) { this.tenderBoqItem = tenderBoqItem; }
    public BigDecimal getQuotedUnitPrice() { return quotedUnitPrice; }
    public void setQuotedUnitPrice(BigDecimal quotedUnitPrice) { this.quotedUnitPrice = quotedUnitPrice; }
    public BigDecimal getQuotedQuantity() { return quotedQuantity; }
    public void setQuotedQuantity(BigDecimal quotedQuantity) { this.quotedQuantity = quotedQuantity; }
    public BigDecimal getQuotedTotal() { return quotedTotal; }
    public void setQuotedTotal(BigDecimal quotedTotal) { this.quotedTotal = quotedTotal; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
}
